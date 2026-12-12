import {
  asc,
  createDatabase,
  deliveryAppLinks,
  eq,
  or,
  tenants,
  withPlatform,
  withTenant,
} from '@brixx/db';
import type { DeliveryPlatform } from '@brixx/shared';
import { recordAudit } from '../audit/audit';
import { loadEnv } from '../config/env';
import { scriptTarget } from './target';

const APPS = {
  bolt: { platform: 'BOLT_FOOD', name: 'Bolt Food' },
  chowdeck: { platform: 'CHOWDECK', name: 'Chowdeck' },
  menufinder: { platform: 'MENUFINDER', name: 'Menufinder' },
  ryno: { platform: 'RYNO', name: 'Ryno' },
} as const satisfies Record<string, { platform: DeliveryPlatform; name: string }>;

const NAMES: Record<string, string> = Object.fromEntries(
  Object.values(APPS).map((app) => [app.platform, app.name]),
);

/**
 * Delivery apps businesses have asked Brixx to connect (12 Dec), until the admin console does it.
 *
 *   pnpm --filter @brixx/api admin:delivery-apps                                   list every request
 *   pnpm --filter @brixx/api admin:connect-app "<business name or slug>" <bolt|chowdeck|menufinder|ryno>
 *
 * Connecting marks it done once the store is linked on the app's side; the owner's dashboard then
 * shows it connected. Add --production for the pilot's database.
 */
async function main() {
  const env = loadEnv();
  const target = scriptTarget(env);
  const [command, wanted, appArg] = target.args.map((arg) => arg.trim());
  if (command !== 'list' && command !== 'connect') {
    throw new Error('Say list, or connect "<business name or slug>" <app>');
  }

  console.log(`Working on ${target.label}.`);
  const { db, pool } = createDatabase(target.url, { max: 1 });
  try {
    if (command === 'list') {
      const rows = await withPlatform(db, (tx) =>
        tx
          .select({
            business: tenants.name,
            slug: tenants.slug,
            platform: deliveryAppLinks.platform,
            storeRef: deliveryAppLinks.storeRef,
            status: deliveryAppLinks.status,
            requestedAt: deliveryAppLinks.requestedAt,
          })
          .from(deliveryAppLinks)
          .innerJoin(tenants, eq(tenants.id, deliveryAppLinks.tenantId))
          .orderBy(asc(deliveryAppLinks.status), asc(deliveryAppLinks.requestedAt)),
      );
      if (!rows.length) {
        console.log('No business has asked for a delivery app yet.');
        return;
      }
      for (const row of rows) {
        console.log(
          `${row.status === 'REQUESTED' ? 'WAITING  ' : 'connected'}  ${row.business} (${row.slug}) on ${NAMES[row.platform]}: "${row.storeRef}", asked ${row.requestedAt.toISOString().slice(0, 10)}`,
        );
      }
      return;
    }

    const app = APPS[appArg as keyof typeof APPS];
    if (!wanted || !app) {
      throw new Error(
        'Say which business and app: admin:connect-app "<business name or slug>" <bolt|chowdeck|menufinder|ryno>',
      );
    }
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
    await withTenant(db, tenant.id, async (tx) => {
      const [link] = await tx
        .select()
        .from(deliveryAppLinks)
        .where(eq(deliveryAppLinks.platform, app.platform));
      if (!link) {
        throw new Error(`${tenant.name} hasn't asked for ${app.name}: they ask on the dashboard`);
      }
      if (link.status === 'CONNECTED') throw new Error(`${app.name} is already connected`);
      await tx
        .update(deliveryAppLinks)
        .set({ status: 'CONNECTED', connectedAt: new Date() })
        .where(eq(deliveryAppLinks.id, link.id));
      await recordAudit(tx, {
        tenantId: tenant.id,
        actorPlatform: 'admin',
        action: 'delivery_app.connected',
        entityType: 'delivery_app',
        entityId: app.platform,
        before: { status: link.status },
        after: { status: 'CONNECTED', storeRef: link.storeRef },
      });
    });
    console.log(`${tenant.name} is connected to ${app.name}. Their dashboard shows it now.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
