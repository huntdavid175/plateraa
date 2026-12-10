import type { OrderSource } from '@brixx/shared';
import { laneOf, type LaneOrder } from './lanes';

/** Delivery apps: they take the customer's money and owe it to the vendor once it's accepted. */
const PLATFORMS: ReadonlySet<OrderSource> = new Set(['BOLT_FOOD', 'CHOWDECK']);

/** Where orders come from without anyone at a counter typing them in. */
const FROM_OUTSIDE: ReadonlySet<OrderSource> = new Set(['STOREFRONT', 'BOLT_FOOD', 'CHOWDECK']);

export const isPlatform = (source: OrderSource) => PLATFORMS.has(source);
export const isFromOutside = (source: OrderSource) => FROM_OUTSIDE.has(source);

/** Where an order from outside came from, as the new-order card names it. */
export const OUTSIDE_NAMES: Partial<Record<OrderSource, string>> = {
  BOLT_FOOD: 'Bolt Food',
  CHOWDECK: 'Chowdeck',
  STOREFRONT: 'Online store',
};

type OutsideOrder = LaneOrder & { source: OrderSource };

/**
 * Whether staff can act on an order from outside yet. A delivery app's new order can, unpaid,
 * since it's paid on the platform once accepted. One from the online store paid online can only
 * once it's paid, so an abandoned checkout never rings.
 */
export function canActOn(order: OutsideOrder, payBeforePrep: boolean): boolean {
  if (!isFromOutside(order.source)) return false;
  if (order.status === 'NEW' && isPlatform(order.source)) return !order.on_hold;
  const lane = laneOf(order, payBeforePrep);
  return lane !== 'awaiting-payment' && lane !== 'done';
}

/** The orders from outside waiting for someone to accept or decline them, in the order given. */
export function waitingToAccept<T extends OutsideOrder>(
  orders: readonly T[],
  payBeforePrep: boolean,
): T[] {
  return orders.filter((order) => order.status === 'NEW' && canActOn(order, payBeforePrep));
}

/** The prep times the slider offers: 5 to 60 minutes, in fives. */
export const PREP_STEP = 5;
export const PREP_MOST = 60;

/** A prep time on the slider: the nearest five minutes, between 5 and 60. */
export function prepStop(minutes: number): number {
  const stepped = Math.round(minutes / PREP_STEP) * PREP_STEP;
  return Math.min(PREP_MOST, Math.max(PREP_STEP, stepped));
}

/** Why an order from outside is declined; the first is what's chosen most. */
export const DECLINE_REASONS = ['Too busy right now', 'Something is out of stock', 'Closing soon'];
