import type {
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentLinkStatus,
  PaymentMethod,
} from '@brixx/shared';
import type { Lane } from './lanes';

export const SOURCE_LABELS: Record<OrderSource, string> = {
  POS: 'Counter',
  PHONE: 'Phone',
  STOREFRONT: 'Online',
  BOLT_FOOD: 'Bolt',
  CHOWDECK: 'Chowdeck',
  MENUFINDER: 'Menufinder',
  RYNO: 'Ryno',
  OTHER: 'Other',
};

export const TYPE_LABELS: Record<OrderType, string> = {
  DINE_IN: 'Dine-in',
  PICKUP: 'Pickup',
  DELIVERY: 'Delivery',
};

/**
 * What kind of order it is, as its card says it: "Dine-in", or "Bolt · Pickup" for one that didn't
 * come in at the counter (older phone orders, and later the platforms' own).
 */
export function kindLabel(order: { source: OrderSource; type: OrderType }): string {
  return order.source === 'POS'
    ? TYPE_LABELS[order.type]
    : `${SOURCE_LABELS[order.source]} · ${TYPE_LABELS[order.type]}`;
}

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  LINK: 'Payment links',
  PLATFORM: 'Paid on the platform',
};

export const LANE_LABELS: Record<Lane, string> = {
  'awaiting-payment': 'Awaiting payment',
  kitchen: 'Kitchen',
  ready: 'Ready',
  'on-hold': 'On hold',
  done: 'Done today',
};

export const STATUS_LABELS: Record<OrderStatus, string> = {
  NEW: 'New',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  COMPLETED: 'Done',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

/** The button that moves an order to its next step, or null when there's none. */
export function nextStepLabel(status: OrderStatus, type: OrderType): string | null {
  switch (status) {
    case 'NEW':
      return 'Accept';
    case 'CONFIRMED':
      return 'Start preparing';
    case 'PREPARING':
      return 'Ready';
    case 'READY':
      return type === 'DELIVERY'
        ? 'Out for delivery'
        : type === 'DINE_IN'
          ? 'Served'
          : 'Handed over';
    case 'OUT_FOR_DELIVERY':
      return 'Delivered';
    default:
      return null;
  }
}

export const CANCEL_REASONS = [
  'Customer left',
  'Customer changed their mind',
  'Out of stock',
  'Entered by mistake',
];

/** How a payment link goes out, for the sheets where one is chosen. */
export const LINK_NOTE =
  "The link is texted to the customer as soon as the tablet is online. The order waits under “Awaiting payment”, and goes to the kitchen once it's paid.";

/** Under a delivery's address in the payment sheet (17 Dec, user decision). */
export const DELIVERY_NOTE =
  'Leave it blank and the customer types it in. Either way, they confirm it and pick their area, which sets the rider’s fee.';

/** The payment sheet's two ways for a delivery. */
export const DELIVERY_LINK_NOTE =
  'The customer gets a text to add their area and address, then pays for the food by MoMo. It goes to the kitchen once it’s paid.';
export const CASH_ON_DELIVERY_NOTE =
  'The customer gets a text to add their area and address. It goes to the kitchen once they confirm. The rider collects the food money and the delivery fee in cash.';

/**
 * Where a customer-given delivery stands (17 Dec), for the order's detail: the text with their
 * page, their details, and the fee still to set for an area they named. Null on other orders.
 */
export function deliveryWords(
  order: {
    delivery_details_status?: 'WAITING' | 'CONFIRMED' | null;
    delivery_link_sent_at: string | null;
    delivery_link_failure: string | null;
    delivery_fee_pending: number | null;
    delivery_area: string | null;
    pay_on_collection?: number | null;
    customer_phone: string | null;
  },
  online: boolean,
): { text: string; tone: 'info' | 'good' | 'amber' | 'red' } | null {
  if (!order.delivery_details_status) return null;
  const to = order.customer_phone ? phoneWords(order.customer_phone) : 'the customer';
  if (order.delivery_details_status === 'CONFIRMED') {
    if (order.delivery_fee_pending) {
      return {
        text: `The customer named their own area${order.delivery_area ? `, ${order.delivery_area}` : ''}. Set the delivery fee before the rider leaves.`,
        tone: 'amber',
      };
    }
    return { text: 'The customer confirmed their delivery details.', tone: 'good' };
  }
  if (order.delivery_link_failure) {
    return {
      text: `The delivery link didn't go. ${order.delivery_link_failure} Text it again, or confirm the details with them on the phone.`,
      tone: 'red',
    };
  }
  const then = order.pay_on_collection === 1 ? 'confirm' : 'pay';
  if (order.delivery_link_sent_at) {
    return {
      text: `Delivery link texted to ${to}. Waiting for them to add their address and ${then}.`,
      tone: 'info',
    };
  }
  return {
    text: online
      ? `Texting the delivery link to ${to}…`
      : `The delivery link goes to ${to} as soon as the tablet is online.`,
    tone: 'info',
  };
}

/** "+233241234567" as people write it: "024 123 4567". */
export function phoneWords(phone: string): string {
  if (!/^\+233\d{9}$/.test(phone)) return phone;
  const national = `0${phone.slice(4)}`;
  return `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

/**
 * A payment link's state, in words, with the colour that goes with it. `online`: whether the
 * tablet can reach the server, so a link not texted yet is either on its way or waiting.
 */
export function linkWords(
  link: { status: PaymentLinkStatus; phone: string; failure: string | null },
  online: boolean,
): { text: string; tone: 'info' | 'good' | 'amber' | 'red' } {
  switch (link.status) {
    case 'QUEUED':
      return {
        text: online
          ? `Sending the payment link to ${phoneWords(link.phone)}…`
          : `Payment link to ${phoneWords(link.phone)} goes out as soon as the tablet is online.`,
        tone: 'info',
      };
    case 'SENT':
      return {
        text: `Payment link texted to ${phoneWords(link.phone)}. Waiting for them to pay.`,
        tone: 'info',
      };
    case 'PAID':
      return { text: 'Paid by payment link.', tone: 'good' };
    case 'FAILED':
      return {
        text: `The payment link didn't go. ${link.failure ?? 'Send it again.'}`,
        tone: 'red',
      };
    case 'EXPIRED':
      return { text: 'The payment link expired unpaid. Send a new one.', tone: 'amber' };
  }
}
