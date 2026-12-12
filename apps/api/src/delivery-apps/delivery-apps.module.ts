import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Put,
} from '@nestjs/common';
import {
  and,
  asc,
  categories,
  channelCommissions,
  deliveryAppLinks,
  eq,
  inArray,
  isNull,
  itemChannelPrices,
  items,
  itemVariants,
  orders,
  sql,
  withTenant,
  type Tx,
} from '@brixx/db';
import {
  DELIVERY_APP_STATUSES,
  DELIVERY_PLATFORMS,
  pesewas,
  type DeliveryPlatform,
} from '@brixx/shared';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { ulid } from 'ulid';
import { z } from 'zod';
import { recordAudit } from '../audit/audit';
import { DATABASE, type DatabaseHandle } from '../database/database.module';
import { Authorized, CurrentActor } from '../identity/guards';
import type { Actor } from '../identity/request-context';
import { businessToday, countsAsSale, dueSql, toPesewas } from '../reports/business-day';

const money = z.number().int();
const price = z.number().int().min(0).max(100_000_000);

const commission = z.object({
  /** Percent of the order in basis points: 1500 is 15%. */
  rateBps: z.number().int().min(0).max(10_000).nullable(),
  /** A fixed amount per order, in pesewas. */
  flatAmount: z.number().int().min(0).max(10_000_000).nullable(),
});

const app = z.object({
  platform: z.enum(DELIVERY_PLATFORMS),
  /** No link yet is `NOT_CONNECTED`. */
  status: z.enum(['NOT_CONNECTED', ...DELIVERY_APP_STATUSES]),
  /** The store's name or ID on the app, as the owner gave it. */
  storeRef: z.string().nullable(),
  requestedAt: z.iso.datetime().nullable(),
  connectedAt: z.iso.datetime().nullable(),
  /** Blank on both: its orders show as gross. */
  commission,
  /** Menu lines (items, or each size) with their own price on this app, of all of them. */
  priced: z.object({ set: z.number().int(), of: z.number().int() }),
  /** The last 7 trading days, today included. */
  week: z.object({
    orders: z.number().int(),
    /** Pesewas; null without `reports.revenue.view`. */
    sales: money.nullable(),
  }),
  lastOrderAt: z.iso.datetime().nullable(),
});

class DeliveryAppsDto extends createZodDto(z.object({ apps: z.array(app) })) {}

class RequestLinkDto extends createZodDto(
  z.object({
    /** The store's name or ID on the app, so Brixx can find it there. */
    storeRef: z.string().trim().min(2).max(120),
  }),
) {}

class CommissionDto extends createZodDto(commission) {}

class AppPricesDto extends createZodDto(
  z.object({
    lines: z.array(
      z.object({
        itemId: z.string(),
        /** A size of the item; null for an item without sizes. */
        variantId: z.string().nullable(),
        itemName: z.string(),
        sizeName: z.string().nullable(),
        categoryId: z.string().nullable(),
        categoryName: z.string().nullable(),
        /** The menu price, in pesewas. */
        menuPrice: money,
        /** The price on this app; null means the menu price. */
        appPrice: money.nullable(),
      }),
    ),
  }),
) {}

class SavePricesDto extends createZodDto(
  z.object({
    /** Only these lines change; null puts a line back on the menu price. */
    prices: z
      .array(
        z.object({ itemId: z.string(), variantId: z.string().nullable(), price: price.nullable() }),
      )
      .max(2000),
  }),
) {}

/** `bolt-food` or `BOLT_FOOD` in an address, as the app it names. */
export function platformOf(param: string): DeliveryPlatform {
  const platform = param.toUpperCase().replaceAll('-', '_');
  if (!(DELIVERY_PLATFORMS as readonly string[]).includes(platform)) {
    throw new NotFoundException('There is no such delivery app');
  }
  return platform as DeliveryPlatform;
}

/**
 * Delivery apps on the dashboard (12 Dec, user request): for each of Bolt Food, Chowdeck,
 * Menufinder and Ryno, whether it's connected, the owner asking Brixx to connect it, its cut, and
 * the menu's prices on it. Brixx links the store on the app's side (`admin:connect-app`), so the
 * owner never handles the app's keys.
 */
@Injectable()
export class DeliveryAppsService {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async list(actor: Actor) {
    const seesSales = actor.capabilities.has('reports.revenue.view');
    return withTenant(this.database.db, actor.tenantId, async (tx) => {
      const { date: today } = await businessToday(tx);
      const links = await tx.select().from(deliveryAppLinks);
      const rates = await tx
        .select()
        .from(channelCommissions)
        .where(inArray(channelCommissions.source, [...DELIVERY_PLATFORMS]));
      const lines = await this.menuLines(tx);
      const onMenu = new Set(lines.map((line) => `${line.itemId}/${line.variantId ?? ''}`));
      const appPrices = await tx
        .select({
          source: itemChannelPrices.source,
          itemId: itemChannelPrices.itemId,
          variantId: itemChannelPrices.variantId,
        })
        .from(itemChannelPrices)
        .where(isNull(itemChannelPrices.deletedAt));
      // Only lines still on the menu count: a price left on a removed size doesn't.
      const pricedOn = (platform: DeliveryPlatform) =>
        appPrices.filter(
          (row) => row.source === platform && onMenu.has(`${row.itemId}/${row.variantId ?? ''}`),
        ).length;
      const week = await tx
        .select({
          source: orders.source,
          orders: sql<number>`count(*)::int`,
          sales: sql<string>`coalesce(sum(${dueSql}) filter (where ${countsAsSale}), 0)`,
        })
        .from(orders)
        .where(
          and(
            inArray(orders.source, [...DELIVERY_PLATFORMS]),
            sql`${orders.businessDate} > ${today}::date - 7`,
          ),
        )
        .groupBy(orders.source);
      const last = await tx
        .select({ source: orders.source, at: sql<Date>`max(${orders.createdAtDevice})` })
        .from(orders)
        .where(inArray(orders.source, [...DELIVERY_PLATFORMS]))
        .groupBy(orders.source);

      return {
        apps: DELIVERY_PLATFORMS.map((platform) => {
          const link = links.find((row) => row.platform === platform);
          const rate = rates.find((row) => row.source === platform);
          const sold = week.find((row) => row.source === platform);
          const lastAt = last.find((row) => row.source === platform)?.at;
          return {
            platform,
            status: link?.status ?? ('NOT_CONNECTED' as const),
            storeRef: link?.storeRef ?? null,
            requestedAt: link?.requestedAt.toISOString() ?? null,
            connectedAt: link?.connectedAt?.toISOString() ?? null,
            commission: { rateBps: rate?.rateBps ?? null, flatAmount: rate?.flatAmount ?? null },
            priced: { set: pricedOn(platform), of: lines.length },
            week: {
              orders: sold?.orders ?? 0,
              sales: seesSales ? toPesewas(sold?.sales) : null,
            },
            lastOrderAt: lastAt ? new Date(lastAt).toISOString() : null,
          };
        }),
      };
    });
  }

  /**
   * Asks Brixx to connect the app, with the store's name or ID on it. Changing the name of a
   * connected one asks again, since Brixx has to find the new store.
   */
  async requestLink(actor: Actor, platform: DeliveryPlatform, storeRef: string) {
    await withTenant(this.database.db, actor.tenantId, async (tx) => {
      const [before] = await tx
        .select()
        .from(deliveryAppLinks)
        .where(eq(deliveryAppLinks.platform, platform));
      if (before?.storeRef === storeRef) return;
      if (before) {
        await tx
          .update(deliveryAppLinks)
          .set({
            storeRef,
            status: 'REQUESTED',
            requestedBy: actor.staffId,
            requestedAt: new Date(),
            connectedAt: null,
          })
          .where(eq(deliveryAppLinks.id, before.id));
      } else {
        await tx.insert(deliveryAppLinks).values({
          id: ulid(),
          tenantId: actor.tenantId,
          platform,
          storeRef,
          requestedBy: actor.staffId,
        });
      }
      await this.audit(tx, actor, 'delivery_app.requested', platform, before ?? null, {
        storeRef,
      });
    });
  }

  /** Cancels a request, or disconnects: Brixx stops the app's orders reaching the tablet. */
  async removeLink(actor: Actor, platform: DeliveryPlatform) {
    await withTenant(this.database.db, actor.tenantId, async (tx) => {
      const [removed] = await tx
        .delete(deliveryAppLinks)
        .where(eq(deliveryAppLinks.platform, platform))
        .returning();
      if (!removed) throw new NotFoundException('That app isn’t connected');
      await this.audit(tx, actor, 'delivery_app.removed', platform, removed, null);
    });
  }

  /** The app's cut, as a percent, a fixed amount or both. Blank on both: gross. */
  async saveCommission(
    actor: Actor,
    platform: DeliveryPlatform,
    input: z.infer<typeof commission>,
  ) {
    await withTenant(this.database.db, actor.tenantId, async (tx) => {
      const [existing] = await tx
        .select()
        .from(channelCommissions)
        .where(eq(channelCommissions.source, platform));
      const { rateBps, flatAmount } = input;
      if (rateBps === null && flatAmount === null) {
        if (existing) {
          await tx.delete(channelCommissions).where(eq(channelCommissions.id, existing.id));
        }
      } else {
        const values = { rateBps, flatAmount: flatAmount === null ? null : pesewas(flatAmount) };
        if (existing) {
          await tx
            .update(channelCommissions)
            .set(values)
            .where(eq(channelCommissions.id, existing.id));
        } else {
          await tx
            .insert(channelCommissions)
            .values({ id: ulid(), tenantId: actor.tenantId, source: platform, ...values });
        }
      }
      await this.audit(
        tx,
        actor,
        'delivery_app.commission',
        platform,
        existing ? { rateBps: existing.rateBps, flatAmount: existing.flatAmount } : null,
        input,
      );
    });
  }

  async prices(actor: Actor, platform: DeliveryPlatform) {
    return withTenant(this.database.db, actor.tenantId, async (tx) => {
      const lines = await this.menuLines(tx);
      const set = await tx
        .select()
        .from(itemChannelPrices)
        .where(and(eq(itemChannelPrices.source, platform), isNull(itemChannelPrices.deletedAt)));
      return {
        lines: lines.map((line) => ({
          ...line,
          appPrice:
            set.find((row) => row.itemId === line.itemId && row.variantId === line.variantId)
              ?.price ?? null,
        })),
      };
    });
  }

  /**
   * Prices on one app for the lines given. Rows are updated or soft-deleted, never replaced, so
   * every change reaches the tablets, as the item editor does it.
   */
  async savePrices(
    actor: Actor,
    platform: DeliveryPlatform,
    input: z.infer<typeof SavePricesDto.schema>['prices'],
  ) {
    await withTenant(this.database.db, actor.tenantId, async (tx) => {
      const lines = await this.menuLines(tx);
      const key = (itemId: string, variantId: string | null) => `${itemId}/${variantId ?? ''}`;
      const known = new Set(lines.map((line) => key(line.itemId, line.variantId)));
      const unknown = input.find((row) => !known.has(key(row.itemId, row.variantId)));
      if (unknown) {
        throw new BadRequestException('One of those items is no longer on the menu');
      }
      const live = await tx
        .select()
        .from(itemChannelPrices)
        .where(and(eq(itemChannelPrices.source, platform), isNull(itemChannelPrices.deletedAt)));
      const changes: {
        itemId: string;
        variantId: string | null;
        from: number | null;
        to: number | null;
      }[] = [];
      for (const row of input) {
        const found = live.find(
          (existing) => existing.itemId === row.itemId && existing.variantId === row.variantId,
        );
        if (row.price === null) {
          if (!found) continue;
          await tx
            .update(itemChannelPrices)
            .set({ deletedAt: new Date() })
            .where(eq(itemChannelPrices.id, found.id));
        } else if (!found) {
          await tx.insert(itemChannelPrices).values({
            id: ulid(),
            tenantId: actor.tenantId,
            itemId: row.itemId,
            variantId: row.variantId,
            source: platform,
            price: pesewas(row.price),
          });
        } else if (found.price !== row.price) {
          await tx
            .update(itemChannelPrices)
            .set({ price: pesewas(row.price) })
            .where(eq(itemChannelPrices.id, found.id));
        } else {
          continue;
        }
        changes.push({ ...row, from: found?.price ?? null, to: row.price });
      }
      if (changes.length) {
        await this.audit(tx, actor, 'delivery_app.prices', platform, null, { changes });
      }
    });
  }

  /**
   * Everything that can be sold: an item without sizes is one line, an item with sizes a line per
   * size. In the menu's order.
   */
  private async menuLines(tx: Tx) {
    const rows = await tx
      .select({
        itemId: items.id,
        itemName: items.name,
        itemPrice: items.price,
        categoryId: categories.id,
        categoryName: categories.name,
        variantId: itemVariants.id,
        sizeName: itemVariants.name,
        sizePrice: itemVariants.price,
      })
      .from(items)
      .leftJoin(categories, and(eq(categories.id, items.categoryId), isNull(categories.deletedAt)))
      .leftJoin(
        itemVariants,
        and(
          eq(itemVariants.itemId, items.id),
          isNull(itemVariants.deletedAt),
          eq(itemVariants.active, true),
        ),
      )
      .where(and(isNull(items.deletedAt), eq(items.active, true)))
      .orderBy(
        sql`${categories.position} nulls last`,
        asc(items.position),
        asc(items.name),
        asc(itemVariants.position),
      );
    return rows.map((row) => ({
      itemId: row.itemId,
      variantId: row.variantId,
      itemName: row.itemName,
      sizeName: row.sizeName,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      menuPrice: row.sizePrice ?? row.itemPrice,
    }));
  }

  private audit(
    tx: Tx,
    actor: Actor,
    action: string,
    platform: DeliveryPlatform,
    before: unknown,
    after: unknown,
  ) {
    return recordAudit(tx, {
      tenantId: actor.tenantId,
      actorStaffId: actor.staffId,
      action,
      entityType: 'delivery_app',
      entityId: platform,
      before,
      after,
    });
  }
}

/**
 * Anyone who sets up the menu sees the apps and sets their prices; connecting one and its cut are
 * the owner's (`settings.manage`).
 */
@Controller('delivery-apps')
@ApiBearerAuth()
export class DeliveryAppsController {
  constructor(private readonly apps: DeliveryAppsService) {}

  @Get()
  @Authorized('catalog.manage')
  @ApiOkResponse({ type: DeliveryAppsDto.Output })
  list(@CurrentActor() actor: Actor) {
    return this.apps.list(actor);
  }

  @Put(':platform/link')
  @Authorized('settings.manage')
  @HttpCode(204)
  @ApiNoContentResponse()
  async requestLink(
    @CurrentActor() actor: Actor,
    @Param('platform') platform: string,
    @Body() body: RequestLinkDto,
  ) {
    await this.apps.requestLink(actor, platformOf(platform), body.storeRef);
  }

  @Delete(':platform/link')
  @Authorized('settings.manage')
  @HttpCode(204)
  @ApiNoContentResponse()
  async removeLink(@CurrentActor() actor: Actor, @Param('platform') platform: string) {
    await this.apps.removeLink(actor, platformOf(platform));
  }

  @Put(':platform/commission')
  @Authorized('settings.manage')
  @HttpCode(204)
  @ApiNoContentResponse()
  async commission(
    @CurrentActor() actor: Actor,
    @Param('platform') platform: string,
    @Body() body: CommissionDto,
  ) {
    await this.apps.saveCommission(actor, platformOf(platform), body);
  }

  @Get(':platform/prices')
  @Authorized('catalog.manage')
  @ApiOkResponse({ type: AppPricesDto.Output })
  prices(@CurrentActor() actor: Actor, @Param('platform') platform: string) {
    return this.apps.prices(actor, platformOf(platform));
  }

  @Put(':platform/prices')
  @Authorized('catalog.manage')
  @HttpCode(204)
  @ApiNoContentResponse()
  async savePrices(
    @CurrentActor() actor: Actor,
    @Param('platform') platform: string,
    @Body() body: SavePricesDto,
  ) {
    await this.apps.savePrices(actor, platformOf(platform), body.prices);
  }
}

@Module({ controllers: [DeliveryAppsController], providers: [DeliveryAppsService] })
export class DeliveryAppsModule {}
