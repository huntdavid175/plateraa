import type { DeliveryDetailsStatus, DeliveryFeeCollector } from './enums.js';
import { ZERO, sub, type Pesewas } from './money.js';
import type { OrderStatus } from './order-state.js';

export interface PayableOrder {
  status: OrderStatus;
  total: Pesewas;
  deliveryFee: Pesewas;
  deliveryFeeCollectedBy: DeliveryFeeCollector | null;
  amountPaid: Pesewas;
  /** An online order paid in cash when it's collected: cooked first, whatever pay before prep says. */
  payOnCollection?: boolean;
  /** A counter delivery whose customer gives their own details: WAITING until they do. */
  deliveryDetailsStatus?: DeliveryDetailsStatus | null;
}

/**
 * A counter delivery still waiting for the customer's own details (17 Dec, user decision). It stays
 * off the kitchen whatever pay before prep says, and isn't a sale yet.
 */
export function awaitsDeliveryDetails(order: Pick<PayableOrder, 'deliveryDetailsStatus'>): boolean {
  return order.deliveryDetailsStatus === 'WAITING';
}

/** What the vendor collects on an order: the total, less the delivery fee when the rider kept it. */
export function amountDue(
  order: Pick<PayableOrder, 'total' | 'deliveryFee' | 'deliveryFeeCollectedBy'>,
): Pesewas {
  return order.deliveryFeeCollectedBy === 'RIDER'
    ? sub(order.total, order.deliveryFee)
    : order.total;
}

export function isFullyPaid(order: Omit<PayableOrder, 'status'>): boolean {
  return order.amountPaid >= amountDue(order);
}

/**
 * Pay before prep (a vendor setting, on by default): an order doesn't go to the kitchen until
 * it's fully paid. Until then it waits as "awaiting payment" and stays off the prep queue. An
 * online order the customer pays for when they collect it is the exception: it's cooked first.
 */
export function isAwaitingPayment(order: PayableOrder, requirePaymentBeforePrep: boolean): boolean {
  return (
    requirePaymentBeforePrep &&
    !order.payOnCollection &&
    (order.status === 'NEW' || order.status === 'CONFIRMED') &&
    !isFullyPaid(order)
  );
}

/** Whether the payment that just landed should send the order to the kitchen, with no extra tap. */
export function paymentStartsPrep(order: PayableOrder, requirePaymentBeforePrep: boolean): boolean {
  return (
    requirePaymentBeforePrep &&
    order.status === 'CONFIRMED' &&
    !awaitsDeliveryDetails(order) &&
    isFullyPaid(order)
  );
}

/**
 * Money a manager still has to give back and record: everything paid on a cancelled order, or
 * whatever was paid over what's due (cash taken, then an old payment link paid as well).
 * Refunds already recorded aren't taken off here.
 */
export function refundOwed(order: PayableOrder): Pesewas {
  if (order.status === 'CANCELLED') return order.amountPaid;
  const over = sub(order.amountPaid, amountDue(order));
  return over > 0 ? over : ZERO;
}
