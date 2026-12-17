import type { Pesewas } from '@brixx/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { id, money, syncColumns, tenantId, timestamps } from './columns.js';
import { customers } from './customers.js';
import {
  arrivalMethod,
  deliveryDetailsStatus,
  deliveryFeeCollector,
  orderSource,
  orderStatus,
  orderType,
  station,
} from './enums.js';
import { devices, staffMembers } from './identity.js';
import { itemVariants, items } from './catalog.js';
import { deliveryZones, locations } from './tenancy.js';

export const orders = pgTable(
  'orders',
  {
    /** ULID generated on the device, so orders can be created offline. */
    id: id(),
    tenantId: tenantId(),
    locationId: text()
      .notNull()
      .references(() => locations.id),
    deviceId: text().references(() => devices.id),
    /** What gets shouted across the counter, e.g. "014". Per device, per day. */
    displayNumber: text().notNull(),
    /** Trading day in the tenant's timezone; daily counters and reports hang off it. */
    businessDate: date({ mode: 'string' }).notNull(),
    source: orderSource().notNull(),
    arrivalMethod: arrivalMethod().notNull(),
    externalReference: text(),
    type: orderType().notNull(),
    status: orderStatus().notNull(),
    onHold: boolean().notNull().default(false),
    /** An online order paid in cash when it's collected: cooked first, whatever pay before prep says. */
    payOnCollection: boolean().notNull().default(false),
    /** Online orders: the unguessable key to the customer's status page. */
    trackToken: text().unique(),
    /**
     * Online orders: the store visit it was placed in (`store_visits.id`), for where it came from.
     * No foreign key: a visit is only ever looked up within the same business. Never synced.
     */
    visitId: text(),
    customerId: text().references(() => customers.id),
    deliveryAddress: text(),
    deliveryZoneId: text().references(() => deliveryZones.id),
    deliveryFee: money()
      .notNull()
      .default(sql`0`),
    deliveryFeeCollectedBy: deliveryFeeCollector(),
    /**
     * A counter delivery whose customer gives their own details (17 Dec, user decision): WAITING
     * until they pick their area and confirm the address on the page behind `trackToken`, then
     * CONFIRMED. Null on every other order.
     */
    deliveryDetailsStatus: deliveryDetailsStatus(),
    /** The area the customer named when theirs isn't one of the vendor's zones ("Other"). */
    deliveryArea: text(),
    /** The customer picked "Other": staff still have to set the rider's fee. */
    deliveryFeePending: boolean().notNull().default(false),
    /** When the text with the customer's page went, or why it couldn't. */
    deliveryLinkSentAt: timestamp({ withTimezone: true }),
    deliveryLinkFailure: text(),
    /** Tries at texting it, and when the sender last claimed it (so two servers never both do). */
    deliveryLinkAttempts: integer().notNull().default(0),
    deliveryLinkClaimedAt: timestamp({ withTimezone: true }),
    note: text(),
    /**
     * Minutes the kitchen said it needs, chosen when an order from outside (Bolt Food, Chowdeck,
     * the online store) is accepted. Null: the longest prep time among its items.
     */
    prepMinutes: integer(),
    /** Discount as entered (percent in bps, or a fixed amount); the result is `discount`. */
    discountBps: integer(),
    discountAmountInput: money(),
    /** Server-computed with priceOrder(); the device's figures are provisional. */
    subtotal: money().notNull(),
    discount: money()
      .notNull()
      .default(sql`0`),
    total: money().notNull(),
    /** Kept up to date by the server in the same transaction as each payment or refund. */
    amountPaid: money()
      .notNull()
      .default(sql`0`),
    /** Why the owner should look at this order (PRICE_MISMATCH, UNAPPROVED_DISCOUNT, …). */
    reviewReasons: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    cancelReason: text(),
    createdBy: text()
      .notNull()
      .references(() => staffMembers.id),
    createdAtDevice: timestamp({ withTimezone: true }).notNull(),
    ...timestamps(),
    ...syncColumns(),
  },
  (t) => [
    index('orders_business_date').on(t.tenantId, t.businessDate),
    index('orders_sync').on(t.tenantId, t.syncXid),
    // The texts with a customer's delivery page still to go out, for the sender's round.
    index('orders_delivery_link_due')
      .on(t.createdAt)
      .where(sql`delivery_details_status is not null and delivery_link_sent_at is null`),
  ],
);

export interface OrderItemModifier {
  modifierId: string;
  name: string;
  unitPriceDelta: Pesewas;
  /**
   * The extra's cost price when it was sold, for the margin in reports. Missing on lines sold
   * before extras had costs, and null when the extra had none. Never sent to the tablets.
   */
  unitCost?: Pesewas | null;
  quantity: number;
}

export const orderItems = pgTable(
  'order_items',
  {
    id: id(),
    tenantId: tenantId(),
    orderId: text()
      .notNull()
      .references(() => orders.id),
    itemId: text()
      .notNull()
      .references(() => items.id),
    variantId: text().references(() => itemVariants.id),
    /** Snapshots: the order keeps what was sold even if the menu changes later. */
    name: text().notNull(),
    variantName: text(),
    unitPrice: money().notNull(),
    costPrice: money(),
    modifiers: jsonb().$type<OrderItemModifier[]>().notNull().default([]),
    quantity: integer().notNull(),
    unitTotal: money().notNull(),
    lineTotal: money().notNull(),
    station: station().notNull(),
    note: text(),
    position: integer().notNull().default(0),
    ...timestamps(),
    ...syncColumns(),
  },
  (t) => [
    index('order_items_order').on(t.orderId),
    index('order_items_sync').on(t.tenantId, t.syncXid),
  ],
);

/** Append-only history of every status change: who, which device, when. */
export const orderEvents = pgTable(
  'order_events',
  {
    id: id(),
    tenantId: tenantId(),
    orderId: text()
      .notNull()
      .references(() => orders.id),
    fromStatus: orderStatus(),
    toStatus: orderStatus().notNull(),
    staffId: text().references(() => staffMembers.id),
    deviceId: text().references(() => devices.id),
    deviceTs: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('order_events_order').on(t.orderId)],
);

/** Public digital receipts, looked up by an unguessable token. */
export const receipts = pgTable(
  'receipts',
  {
    id: id(),
    tenantId: tenantId(),
    orderId: text()
      .notNull()
      .references(() => orders.id),
    token: text().notNull().unique(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('receipts_order').on(t.orderId)],
);
