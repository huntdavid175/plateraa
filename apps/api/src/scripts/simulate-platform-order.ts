import { randomBytes, randomInt } from 'node:crypto';
import {
  and,
  createDatabase,
  eq,
  inArray,
  isNull,
  itemChannelPrices,
  itemModifierGroups,
  itemVariants,
  items,
  locations,
  modifierGroups,
  or,
  orderItems,
  orders,
  sql,
  tenantSettings,
  tenants,
  withPlatform,
  withTenant,
} from '@brixx/db';
import type { OrderSource, OrderType, SyncCommandOf } from '@brixx/shared';
import { ulid } from 'ulid';
import { loadEnv } from '../config/env';
import { businessToday } from '../reports/business-day';
import { onlineStaffId } from '../storefront/online-staff';
import {
  adjustSellableStock,
  quantitiesByItem,
  recordOrderEvent,
  upsertCustomer,
} from '../sync/handlers/common';
import { priceLines } from '../sync/handlers/orders';
import type { HandlerContext } from '../sync/sync.types';

/**
 * Sends a pretend Bolt Food or Chowdeck order to a business, as one will arrive once their APIs
 * are connected: new, waiting for the tablet to accept or decline it, at the platform's prices.
 * It's for trying the tablet's new-order card, so it only ever works on the dev database.
 *
 *   pnpm --filter @brixx/api simulate:platform-order "Test Chop Bar"
 *   pnpm --filter @brixx/api simulate:platform-order "Test Chop Bar" --from chowdeck --pickup
 *   pnpm --filter @brixx/api simulate:platform-order "Test Chop Bar" --every-item
 *
 * `--every-item` puts one of everything on sale on the order (a long ticket, for trying how the
 * tablet lays one out), rather than one to three items at random. Items whose extras must be
 * chosen are left out either way.
 *
 * The tablet shows it at its next sync (every 30 seconds, or at once from More → Sync now).
 */

const PLATFORMS = {
  bolt: { source: 'BOLT_FOOD', name: 'Bolt Food', prefix: 'BF' },
  chowdeck: { source: 'CHOWDECK', name: 'Chowdeck', prefix: 'CD' },
  menufinder: { source: 'MENUFINDER', name: 'Menufinder', prefix: 'MF' },
  ryno: { source: 'RYNO', name: 'Ryno', prefix: 'RY' },
} as const satisfies Record<string, { source: OrderSource; name: string; prefix: string }>;

const NAMES = [
  'Ama Mensah',
  'Kwame Boateng',
  'Efua Owusu',
  'Kofi Asante',
  'Abena Darko',
  'Yaw Appiah',
  'Akosua Frimpong',
  'Kojo Antwi',
];
const ADDRESSES = [
  'East Legon, near A&C Mall',
  'Osu, Oxford Street, by the Total station',
  'Airport Residential, 5th Link Road',
  'Dzorwulu, behind Fiesta Royale',
  'Cantonments, Switchback Road',
  'Labone, 2nd Close, blue gate',
];
const NOTES = [
  'No cutlery please',
  'Extra pepper on the side',
  'Please call when the rider arrives',
  'Less oil, please',
];

type Line = SyncCommandOf<'order.create'>['payload']['lines'][number];

const pick = <T>(list: readonly T[]): T => list[randomInt(list.length)]!;

function shuffled<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function flagValue(args: string[], flag: string): string | undefined {
  const at = args.indexOf(flag);
  return at >= 0 ? args[at + 1] : undefined;
}

async function main() {
  const env = loadEnv();
  const args = process.argv.slice(2);
  if (args.includes('--production')) {
    throw new Error('Pretend orders only go to the dev database, never to production.');
  }
  const fromWord = (flagValue(args, '--from') ?? 'bolt').toLowerCase();
  if (!(fromWord in PLATFORMS)) throw new Error('--from takes bolt, chowdeck, menufinder or ryno');
  const platform = PLATFORMS[fromWord as keyof typeof PLATFORMS];
  const type: OrderType = args.includes('--pickup') ? 'PICKUP' : 'DELIVERY';
  const everyItem = args.includes('--every-item');
  const fromAt = args.indexOf('--from');
  const wanted = args
    .filter((arg, index) => !arg.startsWith('--') && !(fromAt >= 0 && index === fromAt + 1))[0]
    ?.trim();
  if (!wanted) {
    throw new Error(
      'Say which business: simulate:platform-order "<business name or slug>" [--from bolt|chowdeck|menufinder|ryno] [--pickup] [--every-item]',
    );
  }

  const { db, pool } = createDatabase(env.DATABASE_URL, { max: 1 });
  try {
    const matches = await withPlatform(db, (tx) =>
      tx
        .select({ id: tenants.id, name: tenants.name, slug: tenants.slug })
        .from(tenants)
        .where(or(eq(tenants.slug, wanted), eq(tenants.name, wanted))),
    );
    if (!matches.length) throw new Error(`No business is called "${wanted}"`);
    if (matches.length > 1) {
      throw new Error(
        `${matches.length} businesses are called "${wanted}". Use one of these slugs: ${matches.map((m) => m.slug).join(', ')}`,
      );
    }
    const tenant = matches[0]!;

    const sent = await withTenant(db, tenant.id, async (tx) => {
      const today = await businessToday(tx);
      const [settings] = await tx
        .select({ requirePaymentBeforePrep: tenantSettings.requirePaymentBeforePrep })
        .from(tenantSettings);

      // Items that can be sold as they are: on sale today, with no extras that must be chosen.
      const onSale = await tx
        .select()
        .from(items)
        .where(and(isNull(items.deletedAt), eq(items.active, true)));
      const sellable = onSale.filter((item) => item.soldOutOn !== today.date);
      if (!sellable.length) throw new Error(`${tenant.name} has nothing on sale today`);
      const ids = sellable.map((item) => item.id);
      const required = await tx
        .select({ itemId: itemModifierGroups.itemId })
        .from(itemModifierGroups)
        .innerJoin(modifierGroups, eq(modifierGroups.id, itemModifierGroups.groupId))
        .where(
          and(
            inArray(itemModifierGroups.itemId, ids),
            isNull(itemModifierGroups.deletedAt),
            isNull(modifierGroups.deletedAt),
            sql`${modifierGroups.minSelect} > 0`,
          ),
        );
      const mustChoose = new Set(required.map((row) => row.itemId));
      const candidates = sellable.filter((item) => !mustChoose.has(item.id));
      if (!candidates.length) {
        throw new Error(`Every item at ${tenant.name} needs an extra chosen first`);
      }
      const variants = await tx
        .select()
        .from(itemVariants)
        .where(
          and(
            inArray(itemVariants.itemId, ids),
            isNull(itemVariants.deletedAt),
            eq(itemVariants.active, true),
          ),
        );
      const platformPrices = await tx
        .select()
        .from(itemChannelPrices)
        .where(
          and(eq(itemChannelPrices.source, platform.source), isNull(itemChannelPrices.deletedAt)),
        );

      const chosen = everyItem
        ? candidates
        : shuffled(candidates).slice(0, 1 + randomInt(Math.min(3, candidates.length)));
      const lines: Line[] = chosen.map((item) => {
        const variant = variants
          .filter((row) => row.itemId === item.id)
          .sort((a, b) => a.position - b.position)[0];
        const platformPrice = platformPrices.find(
          (row) => row.itemId === item.id && (row.variantId ?? undefined) === variant?.id,
        )?.price;
        return {
          lineId: ulid(),
          itemId: item.id,
          ...(variant ? { variantId: variant.id } : {}),
          quantity: !everyItem && randomInt(4) === 0 ? 2 : 1,
          unitPrice: platformPrice ?? variant?.price ?? item.price,
          modifiers: [],
        };
      });

      // One at a time per business, so two orders can't take the same number.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${tenant.id}), 1)`);
      const [counted] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .where(and(eq(orders.source, platform.source), eq(orders.businessDate, today.date)));
      const number = `${platform.prefix}${(counted?.count ?? 0) + 1}`;

      const staffId = await onlineStaffId(tx, tenant.id);
      const [location] = await tx
        .select({ id: locations.id })
        .from(locations)
        .where(eq(locations.isDefault, true));
      const now = new Date();
      const ctx: HandlerContext = {
        tx,
        tenant: {
          id: tenant.id,
          timezone: today.timezone,
          requirePaymentBeforePrep: settings?.requirePaymentBeforePrep ?? true,
        },
        device: { id: null, tenantId: tenant.id, locationId: location!.id, code: 'W' },
        staff: { staffId, role: 'STAFF', capabilities: new Set() },
        command: { deviceTs: now.toISOString() },
      };

      const customer = pick(NAMES);
      const customerId = await upsertCustomer(ctx, {
        phone: `+23320${String(randomInt(10_000_000)).padStart(7, '0')}`,
        name: customer,
        overwrite: false,
      });
      const orderId = ulid();
      const priced = await priceLines(ctx, {
        orderId,
        source: platform.source,
        lines,
        discount: undefined,
        deliveryFee: undefined,
      });

      await tx.insert(orders).values({
        id: orderId,
        tenantId: tenant.id,
        locationId: location!.id,
        deviceId: null,
        displayNumber: number,
        businessDate: today.date,
        source: platform.source,
        arrivalMethod: 'API',
        externalReference: randomBytes(3).toString('hex'),
        type,
        status: 'NEW',
        customerId,
        deliveryAddress: type === 'DELIVERY' ? pick(ADDRESSES) : null,
        note: randomInt(5) < 2 ? pick(NOTES) : null,
        subtotal: priced.priced.subtotal,
        discount: priced.priced.discount,
        total: priced.priced.total,
        reviewReasons: [...priced.reviewReasons],
        createdBy: staffId,
        createdAtDevice: now,
      });
      await tx.insert(orderItems).values(priced.rows);
      await recordOrderEvent(ctx, orderId, null, 'NEW');
      await adjustSellableStock(ctx, today.date, quantitiesByItem(lines), orderId);

      const what = priced.rows.map((row) => `${row.quantity} × ${row.name}`).join(', ');
      return { number, customer, what, total: priced.priced.total };
    });

    console.log(
      `Sent ${platform.name} order ${sent.number} to ${tenant.name} on the dev database: ${sent.customer}, ${sent.what}, GH₵${(sent.total / 100).toFixed(2)}.`,
    );
    console.log('The tablet shows it at its next sync (within 30 seconds).');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
