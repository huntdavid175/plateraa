import { and, deliveryZones, eq, isNull, orders } from '@brixx/db';
import { add, amountDue, isActive, sub, type Pesewas } from '@brixx/shared';
import { recordAudit } from '../../audit/audit';
import { CommandRejected, type ActingContext, type CommandHandler } from '../sync.types';
import { deviceTime, loadOrder } from './common';
import { startPrepIfPaid } from './money';

type Order = Awaited<ReturnType<typeof loadOrder>>;

/** Where a customer-given delivery goes, as the customer or staff left it. */
export interface DeliveryDetails {
  address: string;
  zoneId: string | null;
  /** The area's name when it isn't one of the vendor's zones. */
  area: string | null;
  /** The rider's fee: part of the order's total, never what the vendor collects. */
  fee: Pesewas;
  /** "Other" picked by the customer: staff still set the fee. */
  feePending: boolean;
}

/** Who made the change, for the audit trail: a staff member on a tablet, or the customer. */
type Actor =
  | { actorStaffId: string; deviceId: string; deviceTs: Date }
  | { actorStaffId?: undefined; actorPlatform: 'customer' };

/** A zone the vendor still delivers to, with its fee, or a refusal in words. */
export async function activeZone(ctx: Pick<ActingContext, 'tx'>, zoneId: string) {
  const [zone] = await ctx.tx
    .select({ id: deliveryZones.id, name: deliveryZones.name, fee: deliveryZones.fee })
    .from(deliveryZones)
    .where(
      and(
        eq(deliveryZones.id, zoneId),
        eq(deliveryZones.active, true),
        isNull(deliveryZones.deletedAt),
      ),
    );
  return zone ?? null;
}

/**
 * Saves a customer-given delivery's details (17 Dec, user decision), and its total with the fee.
 * The fee is the rider's (`RIDER`), so what the vendor collects never changes, paid or not.
 * Confirming takes it off "waiting for delivery details": the kitchen can then start, and with
 * pay before prep, money already taken sends it there now.
 */
export async function saveDeliveryDetails(
  ctx: ActingContext,
  order: Order,
  details: DeliveryDetails,
  confirm: boolean,
  actor: Actor,
): Promise<Order> {
  const total = add(sub(order.subtotal, order.discount), details.fee);
  const deliveryDetailsStatus = confirm ? 'CONFIRMED' : order.deliveryDetailsStatus;
  const [saved] = await ctx.tx
    .update(orders)
    .set({
      deliveryAddress: details.address,
      deliveryZoneId: details.zoneId,
      deliveryArea: details.area,
      deliveryFee: details.fee,
      deliveryFeePending: details.feePending,
      deliveryFeeCollectedBy: 'RIDER',
      deliveryDetailsStatus,
      total,
    })
    .where(eq(orders.id, order.id))
    .returning();
  await recordAudit(ctx.tx, {
    tenantId: ctx.tenant.id,
    ...actor,
    action: 'order.delivery_details',
    entityType: 'order',
    entityId: order.id,
    before: {
      address: order.deliveryAddress,
      zoneId: order.deliveryZoneId,
      area: order.deliveryArea,
      fee: order.deliveryFee,
      status: order.deliveryDetailsStatus,
    },
    after: {
      address: details.address,
      zoneId: details.zoneId,
      area: details.area,
      fee: details.fee,
      status: deliveryDetailsStatus,
    },
  });
  if (order.deliveryDetailsStatus === 'WAITING' && confirm) {
    const status = await startPrepIfPaid(ctx, saved!, saved!.amountPaid);
    return { ...saved!, status };
  }
  return saved!;
}

/** A counter delivery whose customer gives their own details, still open. */
function assertCustomerGiven(order: Order) {
  if (!order.deliveryDetailsStatus) {
    throw new CommandRejected(
      'NOT_CUSTOMER_DETAILS',
      "This order's delivery details weren't asked of the customer",
    );
  }
  if (!isActive(order.status)) {
    throw new CommandRejected('ORDER_CLOSED', 'This order is already finished');
  }
}

/**
 * Staff change the details after the customer calls, set the fee for an area with no zone, or
 * confirm the details for a customer who can't open the page.
 */
export const orderSetDelivery: CommandHandler<'order.set_delivery'> = async (ctx) => {
  const p = ctx.command.payload;
  const order = await loadOrder(ctx.tx, p.orderId);
  assertCustomerGiven(order);
  if (p.zoneId && !(await activeZone(ctx, p.zoneId))) {
    throw new CommandRejected('UNKNOWN_ZONE', 'That delivery zone no longer exists');
  }
  const saved = await saveDeliveryDetails(
    ctx,
    order,
    {
      address: p.address,
      zoneId: p.zoneId ?? null,
      area: p.zoneId ? null : (p.area ?? order.deliveryArea),
      fee: p.fee,
      feePending: false,
    },
    p.confirm === true,
    { actorStaffId: ctx.staff.staffId, deviceId: ctx.device.id, deviceTs: deviceTime(ctx) },
  );
  return {
    orderId: saved.id,
    status: saved.status,
    deliveryDetailsStatus: saved.deliveryDetailsStatus,
    total: saved.total,
  };
};

/**
 * Texts the customer their page again: the text failed, or they lost it. Only while there's
 * something left for them to do there (details to give, or the food to pay for by link).
 */
export const orderSendDeliveryLink: CommandHandler<'order.send_delivery_link'> = async (ctx) => {
  const order = await loadOrder(ctx.tx, ctx.command.payload.orderId);
  assertCustomerGiven(order);
  const owes = !order.payOnCollection && sub(amountDue(order), order.amountPaid) > 0;
  if (order.deliveryDetailsStatus === 'CONFIRMED' && !owes) {
    throw new CommandRejected(
      'NOTHING_TO_SEND',
      'The customer has confirmed their details and has nothing left to pay online',
    );
  }
  await ctx.tx
    .update(orders)
    .set({
      deliveryLinkSentAt: null,
      deliveryLinkFailure: null,
      deliveryLinkAttempts: 0,
      deliveryLinkClaimedAt: null,
    })
    .where(eq(orders.id, order.id));
  await recordAudit(ctx.tx, {
    tenantId: ctx.tenant.id,
    actorStaffId: ctx.staff.staffId,
    deviceId: ctx.device.id,
    action: 'order.delivery_link_requested',
    entityType: 'order',
    entityId: order.id,
    deviceTs: deviceTime(ctx),
  });
  return { orderId: order.id };
};
