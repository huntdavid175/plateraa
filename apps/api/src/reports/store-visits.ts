import { BadRequestException, Controller, Get, Inject, Injectable, Query } from '@nestjs/common';
import { and, eq, isNull, orders, sql, storeVisits, withTenant } from '@brixx/db';
import { STORE_SOURCES, pesewas, type StoreSource } from '@brixx/shared';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { DATABASE, type DatabaseHandle } from '../database/database.module';
import { Authorized, CurrentActor } from '../identity/guards';
import type { Actor } from '../identity/request-context';
import { nullableText } from '../openapi';
import { countsAsSale, dueSql, toPesewas } from './business-day';
import { daysBetween } from './daily';

const MAX_DAYS = 92;
const DAY_MS = 86_400_000;

class StoreQueryDto extends createZodDto(z.object({ from: z.iso.date(), to: z.iso.date() })) {}

const money = z.number().int();
const count = z.number().int();

class StoreReportDto extends createZodDto(
  z.object({
    from: z.string(),
    to: z.string(),
    /** Visits to the store on these days. */
    visits: count,
    /** Visits in which an order was placed that counts as a sale. */
    orderedVisits: count,
    /** Online orders on these days that count as sales, and what they came to. */
    orders: count,
    sales: money,
    /** Where visits and online sales came from, most visits first; only sources with either. */
    bySource: z.array(
      z.object({
        source: z.enum(STORE_SOURCES),
        visits: count,
        orderedVisits: count,
        orders: count,
        sales: money,
      }),
    ),
    /** Online orders that no visit was counted for: placed before counting began, mostly. */
    untracked: z.object({ orders: count, sales: money }),
    byDay: z.array(z.object({ date: z.string(), visits: count, orders: count })),
    /** The first day a visit was counted for this store, on any day; null before the first. */
    countingSince: nullableText(),
  }),
) {}

/**
 * Where the online store's customers come from (28 Nov, user request): visits and online sales
 * by source over a range of trading days. Sales follow the reports' rule (`countsAsSale`: an
 * order waiting for payment isn't one) and what the vendor collects (`dueSql`). A sale belongs to
 * the source of the visit it was placed in; visits are counted by the storefront
 * (`public-store.ts`), never for the dashboard's own preview of the page.
 */
@Injectable()
export class StoreVisitsService {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async report(actor: Actor, from: string, to: string) {
    if (from > to) throw new BadRequestException('The first day comes after the last');
    if ((Date.parse(to) - Date.parse(from)) / DAY_MS >= MAX_DAYS) {
      throw new BadRequestException(`Pick ${MAX_DAYS} days or fewer`);
    }

    return withTenant(this.database.db, actor.tenantId, async (tx) => {
      const visitDays = sql`${storeVisits.businessDate} between ${from}::date and ${to}::date`;
      // Inside the subquery, `orders` is the subquery's own table.
      const orderedIn = sql`exists (select 1 from ${orders} where ${orders.visitId} = ${storeVisits.id} and ${orders.deletedAt} is null and ${countsAsSale})`;

      const visits = await tx
        .select({
          source: storeVisits.source,
          visits: sql<number>`count(*)::int`,
          ordered: sql<number>`(count(*) filter (where ${orderedIn}))::int`,
        })
        .from(storeVisits)
        .where(visitDays)
        .groupBy(storeVisits.source);

      const online = and(
        eq(orders.source, 'STOREFRONT'),
        isNull(orders.deletedAt),
        sql`${orders.businessDate} between ${from}::date and ${to}::date`,
        countsAsSale,
      );
      const sold = await tx
        .select({
          source: storeVisits.source,
          orders: sql<number>`count(*)::int`,
          sales: sql<string>`sum(${dueSql})`,
        })
        .from(orders)
        .leftJoin(storeVisits, eq(storeVisits.id, orders.visitId))
        .where(online)
        .groupBy(storeVisits.source);

      const visitsByDay = await tx
        .select({
          date: sql<string>`${storeVisits.businessDate}::text`,
          n: sql<number>`count(*)::int`,
        })
        .from(storeVisits)
        .where(visitDays)
        .groupBy(storeVisits.businessDate);
      const ordersByDay = await tx
        .select({ date: sql<string>`${orders.businessDate}::text`, n: sql<number>`count(*)::int` })
        .from(orders)
        .where(online)
        .groupBy(orders.businessDate);

      const [first] = await tx
        .select({ date: sql<string | null>`min(${storeVisits.businessDate})::text` })
        .from(storeVisits);

      const known = (source: string | null): source is StoreSource =>
        source !== null && (STORE_SOURCES as readonly string[]).includes(source);
      const bySource = new Map<
        StoreSource,
        { visits: number; orderedVisits: number; orders: number; sales: number }
      >();
      const entry = (source: StoreSource) => {
        const found = bySource.get(source) ?? { visits: 0, orderedVisits: 0, orders: 0, sales: 0 };
        bySource.set(source, found);
        return found;
      };
      for (const row of visits) {
        const into = entry(known(row.source) ? row.source : 'other');
        into.visits += row.visits;
        into.orderedVisits += row.ordered;
      }
      const untracked = { orders: 0, sales: 0 };
      for (const row of sold) {
        const into =
          row.source === null ? untracked : entry(known(row.source) ? row.source : 'other');
        into.orders += row.orders;
        into.sales += toPesewas(row.sales);
      }

      const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
      const rows = [...bySource.entries()].map(([source, figures]) => ({ source, ...figures }));
      return {
        from,
        to,
        visits: sum(rows.map((row) => row.visits)),
        orderedVisits: sum(rows.map((row) => row.orderedVisits)),
        orders: sum(rows.map((row) => row.orders)) + untracked.orders,
        sales: pesewas(sum(rows.map((row) => row.sales)) + untracked.sales),
        bySource: rows
          .sort((a, b) => b.visits - a.visits || b.sales - a.sales)
          .map((row) => ({ ...row, sales: pesewas(row.sales) })),
        untracked: { orders: untracked.orders, sales: pesewas(untracked.sales) },
        byDay: daysBetween(from, to).map((date) => ({
          date,
          visits: visitsByDay.find((row) => row.date === date)?.n ?? 0,
          orders: ordersByDay.find((row) => row.date === date)?.n ?? 0,
        })),
        countingSince: first?.date ?? null,
      };
    });
  }
}

@Controller('reports')
@ApiBearerAuth()
export class StoreVisitsController {
  constructor(private readonly visits: StoreVisitsService) {}

  /** The online store's visits and sales by where they came from, over a range of days. */
  @Get('store')
  @Authorized('reports.revenue.view')
  @ApiOkResponse({ type: StoreReportDto.Output })
  store(@CurrentActor() actor: Actor, @Query() query: StoreQueryDto) {
    return this.visits.report(actor, query.from, query.to);
  }
}
