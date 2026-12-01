import {
  and,
  eq,
  expenses,
  inArray,
  isNull,
  ne,
  orderItems,
  orders,
  payments,
  platformReceivables,
  refunds,
  sql,
  type Tx,
} from '@brixx/db';
import {
  ORDER_TYPES,
  type ExpenseCategory,
  type OrderSource,
  type OrderType,
  type PaymentMethod,
} from '@brixx/shared';
import { awaitingPayment, countsAsSale, dueSql } from './business-day';

/**
 * One trading day's figures, in pesewas: what the day summary shows, and what a range of days
 * adds up. Kept as it is in `daily_reports.figures`, so change `REPORT_VERSION` in daily.ts
 * whenever this changes shape or meaning.
 *
 * Everything hangs off the orders' trading day, so a link paid late counts on the day its order
 * was taken. Expenses count on the day they were spent.
 */
export interface DayFigures {
  /** Orders that count as sales: not cancelled or refunded, and not waiting for payment. */
  orders: number;
  /** What those orders are worth to the vendor. */
  sales: number;
  /** Still owed by customers on those orders (cooked before paying: pay before prep off). */
  unpaid: number;
  /**
   * Orders waiting for payment before the kitchen starts (pay before prep), and what they'd be
   * worth. Not sales yet: they may never be paid, and close on their own once the link runs out.
   */
  awaitingOrders: number;
  awaitingAmount: number;
  /** Cash and payment-link money collected on the day's orders, less refunds given back. */
  moneyIn: number;
  /** Paid via Bolt Food or Chowdeck: they owe it and pay it out later. */
  platformOwed: number;
  /** What Bolt Food and Chowdeck are expected to keep, where the owner set a commission. */
  commissionEstimate: number;
  /** The day's expenses, drawer payouts included. */
  moneyOut: number;
  /** How many expenses. */
  expenses: number;
  /** Expenses that bought stock. */
  purchases: number;
  /**
   * By the hour each order was taken, in the business's timezone: how many orders counted as
   * sales (what shows the busy hours), and the money in on them.
   */
  byHour: { hour: number; orders: number; moneyIn: number }[];
  bySource: { source: OrderSource; orders: number; sales: number }[];
  /** Dine-in, pickup and delivery, in that order. */
  byType: { type: OrderType; orders: number; sales: number }[];
  byMethod: { method: PaymentMethod; amount: number }[];
  /**
   * Every item sold, best sellers first. Each line keeps the item's cost price from when it was
   * sold, and each extra's, so the margin is on what they cost then. Lines sold before the item
   * had a cost have none: `costedQuantity` of `quantity` had one, `costedSales` is what those
   * were priced at and `cost` what they cost to make. Extras count on both sides where they had
   * a cost; an extra without one is left out of both, so it doesn't flatter the margin.
   */
  byItem: ItemFigures[];
  byCategory: { category: ExpenseCategory; amount: number }[];
  /** Orders each person took, and the cash they took on the day's orders. */
  staff: { staffId: string; orders: number; sales: number; cash: number }[];
}

export interface ItemFigures {
  name: string;
  quantity: number;
  sales: number;
  costedQuantity: number;
  costedSales: number;
  cost: number;
}

export function emptyDay(): DayFigures {
  return {
    orders: 0,
    sales: 0,
    unpaid: 0,
    awaitingOrders: 0,
    awaitingAmount: 0,
    moneyIn: 0,
    platformOwed: 0,
    commissionEstimate: 0,
    moneyOut: 0,
    expenses: 0,
    purchases: 0,
    byHour: [],
    bySource: [],
    byType: [],
    byMethod: [],
    byItem: [],
    byCategory: [],
    staff: [],
  };
}

/**
 * For one order line, the extras that had a cost when sold, added up per portion: their price
 * (`unitPriceDelta`) or their cost (`unitCost`), each times how many of it went on.
 */
const costedExtras = (field: 'unitPriceDelta' | 'unitCost') =>
  sql`(select coalesce(sum((m->>${field})::bigint * (m->>'quantity')::int), 0) from jsonb_array_elements(${orderItems.modifiers}) m where m->>'unitCost' is not null)`;

/** A Postgres sum (bigint, which arrives as a string) as a number. */
const n = (value: string | number | null | undefined) => Number(value ?? 0);

/** Adds orders and sales to the entry `matches` finds in `list`, making it if there's none. */
function tallyInto<T extends { orders: number; sales: number }>(
  list: T[],
  matches: (entry: T) => boolean,
  fresh: () => T,
  orders: number,
  sales: number,
) {
  let entry = list.find(matches);
  if (!entry) {
    entry = fresh();
    list.push(entry);
  }
  entry.orders += orders;
  entry.sales += sales;
}

/**
 * Works out the figures for each of `dates` from the orders, payments, refunds and expenses
 * themselves. The same queries whether it's one day or ninety: each is grouped by day.
 */
export async function workOutDays(
  tx: Tx,
  timezone: string,
  dates: string[],
): Promise<Map<string, DayFigures>> {
  const days = new Map(dates.map((date) => [date, emptyDay()]));
  if (!dates.length) return days;
  const day = (date: string) => days.get(date)!;

  const ofDays = and(inArray(orders.businessDate, dates), isNull(orders.deletedAt));
  const sales = and(ofDays, countsAsSale);
  // Money already taken on a cancelled order still counts until the refund is recorded.
  const confirmed = and(ofDays, eq(payments.status, 'CONFIRMED'), isNull(payments.deletedAt));
  const spent = and(inArray(expenses.spentOn, dates), isNull(expenses.deletedAt));
  const hourTaken = sql<number>`extract(hour from ${orders.createdAtDevice} at time zone ${timezone})::int`;

  // Where the orders came from and how the customers got them, in one pass.
  const byKind = await tx
    .select({
      date: orders.businessDate,
      source: orders.source,
      type: orders.type,
      orders: sql<number>`count(*)::int`,
      sales: sql<string>`sum(${dueSql})`,
      unpaid: sql<string>`sum(greatest(${dueSql} - ${orders.amountPaid}, 0))`,
    })
    .from(orders)
    .where(sales)
    .groupBy(orders.businessDate, orders.source, orders.type);

  const awaiting = await tx
    .select({
      date: orders.businessDate,
      orders: sql<number>`count(*)::int`,
      amount: sql<string>`sum(${dueSql})`,
    })
    .from(orders)
    .where(and(ofDays, awaitingPayment))
    .groupBy(orders.businessDate);

  const byMethod = await tx
    .select({
      date: orders.businessDate,
      method: payments.method,
      amount: sql<string>`sum(${payments.amount})`,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(confirmed)
    .groupBy(orders.businessDate, payments.method);

  // Grouped by position: the hour's expression carries the timezone as a parameter.
  const takenByHour = await tx
    .select({
      date: orders.businessDate,
      hour: hourTaken,
      orders: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(sales)
    .groupBy(sql`1, 2`);

  const collectedByHour = await tx
    .select({
      date: orders.businessDate,
      hour: hourTaken,
      amount: sql<string>`sum(${payments.amount})`,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(and(confirmed, ne(payments.method, 'PLATFORM')))
    .groupBy(sql`1, 2`);

  const refundedByHour = await tx
    .select({
      date: orders.businessDate,
      hour: hourTaken,
      amount: sql<string>`sum(${refunds.amount})`,
    })
    .from(refunds)
    .innerJoin(orders, eq(orders.id, refunds.orderId))
    .where(and(ofDays, isNull(refunds.deletedAt), ne(refunds.method, 'PLATFORM')))
    .groupBy(sql`1, 2`);

  const owed = await tx
    .select({
      date: orders.businessDate,
      gross: sql<string>`sum(${platformReceivables.gross})`,
      commission: sql<string>`coalesce(sum(${platformReceivables.commissionEstimate}), 0)`,
    })
    .from(platformReceivables)
    .innerJoin(orders, eq(orders.id, platformReceivables.orderId))
    .where(sales)
    .groupBy(orders.businessDate);

  const out = await tx
    .select({
      date: expenses.spentOn,
      total: sql<string>`sum(${expenses.amount})`,
      count: sql<number>`count(*)::int`,
      purchases: sql<string>`coalesce(sum(${expenses.amount}) filter (where ${expenses.stockItemId} is not null), 0)`,
    })
    .from(expenses)
    .where(spent)
    .groupBy(expenses.spentOn);

  const byCategory = await tx
    .select({
      date: expenses.spentOn,
      category: expenses.category,
      amount: sql<string>`sum(${expenses.amount})`,
    })
    .from(expenses)
    .where(spent)
    .groupBy(expenses.spentOn, expenses.category);

  const byItem = await tx
    .select({
      date: orders.businessDate,
      name: orderItems.name,
      quantity: sql<number>`sum(${orderItems.quantity})::int`,
      sales: sql<string>`sum(${orderItems.lineTotal})`,
      costedQuantity: sql<number>`coalesce(sum(${orderItems.quantity}) filter (where ${orderItems.costPrice} is not null), 0)::int`,
      costedSales: sql<string>`coalesce(sum((${orderItems.unitPrice} + ${costedExtras('unitPriceDelta')}) * ${orderItems.quantity}) filter (where ${orderItems.costPrice} is not null), 0)`,
      cost: sql<string>`coalesce(sum((${orderItems.costPrice} + ${costedExtras('unitCost')}) * ${orderItems.quantity}), 0)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(sales, isNull(orderItems.deletedAt)))
    .groupBy(orders.businessDate, orderItems.name);

  const takenBy = await tx
    .select({
      date: orders.businessDate,
      staffId: orders.createdBy,
      orders: sql<number>`count(*)::int`,
      sales: sql<string>`sum(${dueSql})`,
    })
    .from(orders)
    .where(sales)
    .groupBy(orders.businessDate, orders.createdBy);

  const cashBy = await tx
    .select({
      date: orders.businessDate,
      staffId: payments.collectedBy,
      amount: sql<string>`sum(${payments.amount})`,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(and(confirmed, eq(payments.method, 'CASH')))
    .groupBy(orders.businessDate, payments.collectedBy);

  for (const row of byKind) {
    const d = day(row.date);
    d.orders += row.orders;
    d.sales += n(row.sales);
    d.unpaid += n(row.unpaid);
    tallyInto(
      d.bySource,
      (entry) => entry.source === row.source,
      () => ({ source: row.source, orders: 0, sales: 0 }),
      row.orders,
      n(row.sales),
    );
    tallyInto(
      d.byType,
      (entry) => entry.type === row.type,
      () => ({ type: row.type, orders: 0, sales: 0 }),
      row.orders,
      n(row.sales),
    );
  }
  for (const row of awaiting) {
    const d = day(row.date);
    d.awaitingOrders = row.orders;
    d.awaitingAmount = n(row.amount);
  }
  for (const row of byMethod) {
    day(row.date).byMethod.push({ method: row.method, amount: n(row.amount) });
  }

  const hours = new Map<string, Map<number, { orders: number; moneyIn: number }>>();
  const hourOf = (date: string, hour: number) => {
    const ofDay = hours.get(date) ?? new Map<number, { orders: number; moneyIn: number }>();
    hours.set(date, ofDay);
    const entry = ofDay.get(hour) ?? { orders: 0, moneyIn: 0 };
    ofDay.set(hour, entry);
    return entry;
  };
  for (const row of takenByHour) hourOf(row.date, row.hour).orders += row.orders;
  for (const row of collectedByHour) hourOf(row.date, row.hour).moneyIn += n(row.amount);
  for (const row of refundedByHour) hourOf(row.date, row.hour).moneyIn -= n(row.amount);
  for (const [date, ofDay] of hours) {
    const d = day(date);
    d.byHour = [...ofDay.entries()]
      .sort(([a], [b]) => a - b)
      .map(([hour, entry]) => ({ hour, ...entry }));
    d.moneyIn = d.byHour.reduce((sum, hour) => sum + hour.moneyIn, 0);
  }

  for (const row of owed) {
    const d = day(row.date);
    d.platformOwed = n(row.gross);
    d.commissionEstimate = n(row.commission);
  }
  for (const row of out) {
    const d = day(row.date);
    d.moneyOut = n(row.total);
    d.expenses = row.count;
    d.purchases = n(row.purchases);
  }
  for (const row of byCategory) {
    day(row.date).byCategory.push({ category: row.category, amount: n(row.amount) });
  }
  for (const row of byItem) {
    day(row.date).byItem.push({
      name: row.name,
      quantity: row.quantity,
      sales: n(row.sales),
      costedQuantity: row.costedQuantity,
      costedSales: n(row.costedSales),
      cost: n(row.cost),
    });
  }

  const staffOf = (date: string, staffId: string) => {
    const d = day(date);
    let entry = d.staff.find((s) => s.staffId === staffId);
    if (!entry) {
      entry = { staffId, orders: 0, sales: 0, cash: 0 };
      d.staff.push(entry);
    }
    return entry;
  };
  for (const row of takenBy) {
    const entry = staffOf(row.date, row.staffId);
    entry.orders = row.orders;
    entry.sales = n(row.sales);
  }
  for (const row of cashBy) staffOf(row.date, row.staffId).cash = n(row.amount);

  for (const d of days.values()) {
    d.byType.sort((a, b) => ORDER_TYPES.indexOf(a.type) - ORDER_TYPES.indexOf(b.type));
    d.byItem.sort((a, b) => b.sales - a.sales);
    d.byCategory.sort((a, b) => b.amount - a.amount);
  }
  return days;
}
