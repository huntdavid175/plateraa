import type { OrderSource, OrderType, PaymentLinkStatus } from '@brixx/shared';
import { cedis } from '../ui/theme';
import { canActOn } from './incoming';
import type { LaneOrder } from './lanes';
import { SOURCE_LABELS, TYPE_LABELS, phoneWords } from './words';

export interface WatchedOrder extends LaneOrder {
  id: string;
  display_number: string;
  source: OrderSource;
  type: OrderType;
  /** The tablet it was placed on; null for online orders. */
  device_id: string | null;
  /** A delivery whose customer gives their own details (17 Dec), and how its text went. */
  delivery_details_status?: 'WAITING' | 'CONFIRMED' | null;
  delivery_link_sent_at?: string | null;
  delivery_link_failure?: string | null;
  delivery_fee_pending?: number | null;
  delivery_area?: string | null;
  customer_phone?: string | null;
}

export interface WatchedLink {
  id: string;
  order_id: string;
  /** The tablet that asked for it; null for the online store's own. */
  device_id: string | null;
  status: PaymentLinkStatus;
  phone: string;
  failure: string | null;
}

/** A note for the counter, and whether it rings the new-order chime. */
export interface OrderAlert {
  id: string;
  title: string;
  detail: string;
  tone: 'order' | 'good' | 'problem';
  chime: boolean;
  /**
   * A new order waiting for Accept. While someone is on the till its card asks for that, so
   * only the chime is needed; on the lock screen the note still shows.
   */
  awaitsAccept?: boolean;
}

/** What the tablet has already told staff about. */
export interface Heard {
  orders: ReadonlySet<string>;
  links: ReadonlyMap<string, PaymentLinkStatus>;
  /** Where each customer-given delivery from this tablet stood (`deliveryStage`). */
  deliveries: ReadonlyMap<string, DeliveryStage>;
}

/** A customer-given delivery's text and details, as far as the counter needs telling. */
type DeliveryStage = 'queued' | 'sent' | 'failed' | 'confirmed';

function deliveryStage(order: WatchedOrder): DeliveryStage | null {
  if (!order.delivery_details_status) return null;
  if (order.delivery_details_status === 'CONFIRMED') return 'confirmed';
  if (order.delivery_link_failure) return 'failed';
  return order.delivery_link_sent_at ? 'sent' : 'queued';
}

/**
 * Compares the tablet's orders and payment links with what was already heard, and says what's new:
 * - an order from outside (the online store, Bolt Food, Chowdeck), once staff can act on it
 *   (`canActOn`): one paid online only once it's paid, so an abandoned checkout never rings;
 * - each change to a payment link sent from this tablet (texted, paid, failed, expired);
 * - a delivery from this tablet whose customer gives their own details: the text with their page
 *   going or failing, and their details coming in (with the chime: it may now go to the kitchen).
 *
 * The first look only takes note, so opening the app doesn't announce the day so far.
 */
export function listen(
  heard: Heard | null,
  orders: readonly WatchedOrder[],
  links: readonly WatchedLink[],
  context: { deviceId: string; payBeforePrep: boolean },
): { heard: Heard; alerts: OrderAlert[] } {
  const actionable = orders.filter((order) => canActOn(order, context.payBeforePrep));
  const byId = new Map(orders.map((order) => [order.id, order]));
  const linkStatuses = new Map(links.map((link) => [link.id, link.status]));
  const stages = new Map<string, DeliveryStage>();
  for (const order of orders) {
    const stage = deliveryStage(order);
    if (stage && order.device_id === context.deviceId) stages.set(order.id, stage);
  }
  if (!heard) {
    return {
      heard: {
        orders: new Set(actionable.map((order) => order.id)),
        links: linkStatuses,
        deliveries: stages,
      },
      alerts: [],
    };
  }

  const alerts: OrderAlert[] = [];
  // Orders that have left the tablet's list won't come back, so they needn't be remembered.
  const heardOrders = new Set([...heard.orders].filter((id) => byId.has(id)));
  for (const order of actionable) {
    if (heardOrders.has(order.id)) continue;
    heardOrders.add(order.id);
    alerts.push(arrived(order));
  }

  for (const link of links) {
    const was = heard.links.get(link.id);
    const order = byId.get(link.order_id);
    // Links this tablet asked for, on any order: an online one, or one placed before the tablet
    // was set up again.
    if (!was || was === link.status || !order || link.device_id !== context.deviceId) continue;
    const alert = linkChanged(link, order.display_number);
    if (alert) alerts.push(alert);
  }
  for (const [orderId, stage] of stages) {
    const was = heard.deliveries.get(orderId);
    if (was === stage) continue;
    // One placed since the last look starts out queued; only what happens after that is said.
    const alert = deliveryChanged(byId.get(orderId)!, stage);
    if (alert && (was || stage !== 'queued')) alerts.push(alert);
  }
  return { heard: { orders: heardOrders, links: linkStatuses, deliveries: stages }, alerts };
}

function deliveryChanged(order: WatchedOrder, stage: DeliveryStage): OrderAlert | null {
  const id = `delivery:${order.id}:${stage}`;
  const number = order.display_number;
  switch (stage) {
    case 'sent':
      return {
        id,
        title: 'Delivery link sent',
        detail: `${number}: texted to ${order.customer_phone ? phoneWords(order.customer_phone) : 'the customer'}. Waiting for their address.`,
        tone: 'good',
        chime: false,
      };
    case 'failed':
      return {
        id,
        title: 'Delivery link didn’t go',
        detail: `${number}: ${order.delivery_link_failure ?? ''} Text it again from Orders, or call them.`,
        tone: 'problem',
        chime: false,
      };
    case 'confirmed': {
      const cash = order.pay_on_collection === 1;
      const fee = order.delivery_fee_pending
        ? ` Set the delivery fee for ${order.delivery_area ?? 'their area'}.`
        : '';
      return {
        id,
        title: `${number}: delivery details are in`,
        detail: cash
          ? `Cash on delivery. It’s with the kitchen.${fee}`
          : `Waiting for them to pay.${fee}`,
        tone: cash ? 'order' : 'good',
        chime: cash,
      };
    }
    default:
      return null;
  }
}

function arrived(order: WatchedOrder): OrderAlert {
  const from = order.source === 'STOREFRONT' ? 'online' : SOURCE_LABELS[order.source];
  const cash = order.pay_on_collection === 1 ? ' Cash when collected.' : '';
  const next = order.status === 'NEW' ? 'Accept it under Orders.' : 'It’s with the kitchen.';
  return {
    id: `order:${order.id}`,
    title: `New ${from} order ${order.display_number}`,
    detail: `${TYPE_LABELS[order.type]} · ${cedis(order.total)}.${cash} ${next}`,
    tone: 'order',
    chime: true,
    awaitsAccept: order.status === 'NEW',
  };
}

function linkChanged(link: WatchedLink, number: string): OrderAlert | null {
  const id = `link:${link.id}:${link.status}`;
  switch (link.status) {
    case 'SENT':
      return {
        id,
        title: 'Payment link sent',
        detail: `${number}: texted to ${phoneWords(link.phone)}. Waiting for them to pay.`,
        tone: 'good',
        chime: false,
      };
    case 'PAID':
      // The payment moves the order on to the kitchen, so it rings like a new order.
      return {
        id,
        title: `${number} is paid`,
        detail: 'Paid by payment link. It’s with the kitchen.',
        tone: 'good',
        chime: true,
      };
    case 'FAILED':
      return {
        id,
        title: 'Payment link didn’t go',
        detail: `${number}: ${link.failure ?? 'Send it again from Orders.'}`,
        tone: 'problem',
        chime: false,
      };
    case 'EXPIRED':
      return {
        id,
        title: 'Payment link expired',
        detail: `${number} wasn’t paid. Send a new link from Orders.`,
        tone: 'problem',
        chime: false,
      };
    default:
      return null;
  }
}
