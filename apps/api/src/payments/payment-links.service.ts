import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import {
  and,
  asc,
  customers,
  eq,
  inArray,
  isNull,
  lt,
  moolreAccounts,
  or,
  orders,
  paymentLinks,
  payments,
  providerEvents,
  sql,
  tenantSettings,
  tenants,
  withPlatform,
  withTenant,
  type Tx,
} from '@brixx/db';
import { amountDue, isAwaitingPayment, sub, type Pesewas } from '@brixx/shared';
import * as Sentry from '@sentry/nestjs';
import { ulid } from 'ulid';
import { recordAudit } from '../audit/audit';
import { ENV, type Env } from '../config/env';
import { DATABASE, type DatabaseHandle } from '../database/database.module';
import { AWAITING } from '../platform/businesses';
import { addToAmountPaid, startPrepIfPaid } from '../sync/handlers/money';
import { cancelOrder } from '../sync/handlers/orders';
import type { ActingContext, HandlerContext, TenantInfo } from '../sync/sync.types';
import {
  MOOLRE,
  MOOLRE_CALLBACK_IPS,
  MoolreError,
  deliveryMessage,
  linkMessage,
  type MoolreAccount,
  type MoolreApi,
} from './moolre';
import { openSecret } from './secrets';

/** Tries at making and texting a link before it's marked as failed. */
const MAX_ATTEMPTS = 5;
/** A link being worked on is left alone by anyone else for this long. */
const CLAIM_MS = 2 * 60_000;
/** An open link is checked with Moolre this often, in case its callback never arrives. */
const CHECK_EVERY_MS = 3 * 60_000;
/** Moolre may confirm a payment a little after the link itself has expired. */
const EXPIRY_GRACE_MS = 10 * 60_000;
const TICK_MS = 60_000;
/**
 * An order waiting for payment closes this long after its last link ran out (19 Nov, user
 * decision): it was never cooked, and may never be paid.
 */
export const CLOSE_UNPAID_AFTER_MS = 2 * 60 * 60_000;
/** Why the order closed, as the tablet and the dashboard show it. */
export const NOT_PAID_REASON = 'Not paid: the payment link ran out';

type Outcome = 'PAID' | 'PENDING' | 'FAILED' | 'EXPIRED' | 'UNKNOWN';

/**
 * What a Moolre refusal means for the counter, in words, with Moolre's own code so the cause can
 * be looked up. `stage`: whether making the link or texting it failed.
 */
export function failureWords(error: unknown, stage: 'link' | 'text' = 'link'): string {
  if (!(error instanceof MoolreError)) return "The link couldn't be made. Send it again.";
  const detail = `(${error.code}: ${error.message.replace(/\.+$/, '')})`.slice(0, 120);
  switch (error.code) {
    case 'NOT_CONNECTED':
      return "This business hasn't connected payment yet.";
    case 'NOT_SET_UP':
    case 'SMS_NOT_SET_UP':
      return "Payment links aren't set up on the server yet.";
    case 'ASMS07':
      return "The text couldn't go: the sender name isn't approved yet.";
    case 'INP02':
      return 'This link was already made. Send a new one.';
    case 'UNREACHABLE':
      return "The payment service couldn't be reached. Send the link again.";
    default:
      if (error.code.startsWith('AIN')) {
        return stage === 'text'
          ? `Brixx's text message key wasn't accepted ${detail}.`
          : `This business's payment details weren't accepted ${detail}.`;
      }
      return `The payment service said: ${error.message}`.slice(0, 160);
  }
}

async function tenantInfo(tx: Tx, tenantId: string): Promise<TenantInfo> {
  const [row] = await tx
    .select({
      timezone: tenants.timezone,
      requirePaymentBeforePrep: tenantSettings.requirePaymentBeforePrep,
    })
    .from(tenants)
    .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id));
  return {
    id: tenantId,
    timezone: row?.timezone ?? 'Africa/Accra',
    requirePaymentBeforePrep: row?.requirePaymentBeforePrep ?? true,
  };
}

/**
 * Payment links after the tablet asks for one (plan.md §2.5): make the link in the vendor's own
 * Moolre account, text it, and record the money once Moolre confirms it. Callbacks are only a
 * nudge: the money counts once Moolre's status check says it's paid. Open links are also checked
 * every few minutes, in case a callback never comes.
 */
@Injectable()
export class PaymentLinks implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(PaymentLinks.name);
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private readonly pending = new Set<Promise<unknown>>();

  constructor(
    @Inject(DATABASE) private readonly database: DatabaseHandle,
    @Inject(ENV) private readonly env: Env,
    @Inject(MOOLRE) private readonly moolre: MoolreApi,
  ) {}

  onApplicationBootstrap() {
    if (!this.env.RUN_PAYMENT_LINKS) return;
    this.timer = setInterval(() => this.sendSoon(), TICK_MS);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Sends what's queued and checks what's open, soon, and never twice at once. */
  sendSoon(): void {
    if (!this.env.RUN_PAYMENT_LINKS) return;
    if (this.running) {
      this.again = true;
      return;
    }
    this.running = this.work()
      .catch((error: unknown) => this.report('Payment link work failed', error))
      .finally(() => {
        this.running = null;
        if (this.again) {
          this.again = false;
          this.sendSoon();
        }
      });
  }

  /** Waits for anything started in the background (tests). */
  async settle(): Promise<void> {
    while (this.running || this.pending.size) {
      await Promise.allSettled([this.running, ...this.pending]);
    }
  }

  async work(): Promise<void> {
    await this.sendQueued();
    await this.sendDeliveryLinks();
    await this.checkOpen();
    await this.closeUnpaid();
  }

  /** The customer's page for an order, where they give delivery details, pay and follow it. */
  orderPageUrl(slug: string, token: string): string {
    return `${this.env.STOREFRONT_URL}/${slug}/o/${token}`;
  }

  private async sendDeliveryLinks(): Promise<void> {
    const due = await withPlatform(this.db, (tx) =>
      tx
        .select({ id: orders.id, tenantId: orders.tenantId })
        .from(orders)
        .where(
          and(
            sql`${orders.deliveryDetailsStatus} is not null and ${orders.deliveryLinkSentAt} is null`,
            isNull(orders.deliveryLinkFailure),
            or(
              isNull(orders.deliveryLinkClaimedAt),
              lt(orders.deliveryLinkClaimedAt, new Date(Date.now() - CLAIM_MS)),
            ),
          ),
        )
        .orderBy(asc(orders.createdAt))
        .limit(20),
    );
    for (const order of due) await this.sendDeliveryLink(order.tenantId, order.id);
  }

  /**
   * Texts a customer the page where they give their own delivery details (17 Dec, user
   * decision), then pay by link or confirm cash on delivery. Claimed first, like a payment link.
   */
  async sendDeliveryLink(tenantId: string, orderId: string): Promise<void> {
    const claimed = await withTenant(this.db, tenantId, async (tx) => {
      const [order] = await tx
        .update(orders)
        .set({
          deliveryLinkAttempts: sql`${orders.deliveryLinkAttempts} + 1`,
          deliveryLinkClaimedAt: new Date(),
        })
        .where(
          and(
            eq(orders.id, orderId),
            isNull(orders.deliveryLinkSentAt),
            isNull(orders.deliveryLinkFailure),
            or(
              isNull(orders.deliveryLinkClaimedAt),
              lt(orders.deliveryLinkClaimedAt, new Date(Date.now() - CLAIM_MS)),
            ),
          ),
        )
        .returning();
      if (!order) return null;
      const [business] = await tx.select({ name: tenants.name, slug: tenants.slug }).from(tenants);
      const [customer] = order.customerId
        ? await tx
            .select({ phone: customers.phone })
            .from(customers)
            .where(eq(customers.id, order.customerId))
        : [];
      return { order, business: business!, phone: customer?.phone ?? null };
    });
    if (!claimed) return;
    const { order, business, phone } = claimed;

    const fail = (failure: string) =>
      withTenant(this.db, tenantId, (tx) =>
        tx
          .update(orders)
          .set({ deliveryLinkFailure: failure })
          .where(and(eq(orders.id, order.id), isNull(orders.deliveryLinkSentAt))),
      );

    if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
      await fail('The order was cancelled before the text went out.');
      return;
    }
    if (!phone || !order.trackToken) {
      await fail("There's no number to text the customer.");
      return;
    }
    try {
      await this.moolre.sendSms({
        phone,
        message: deliveryMessage(
          business.name,
          order.displayNumber,
          this.orderPageUrl(business.slug, order.trackToken),
          !order.payOnCollection,
        ),
        ref: `${order.id}-d${order.deliveryLinkAttempts}`,
      });
      await withTenant(this.db, tenantId, (tx) =>
        tx
          .update(orders)
          .set({ deliveryLinkSentAt: new Date(), deliveryLinkFailure: null })
          .where(eq(orders.id, order.id)),
      );
    } catch (error) {
      if (
        error instanceof MoolreError &&
        error.retryable &&
        order.deliveryLinkAttempts < MAX_ATTEMPTS
      ) {
        return;
      }
      if (error instanceof MoolreError) {
        this.logger.warn(`Delivery link for ${order.id}: ${error.code} ${error.message}`);
      } else {
        this.report(`Delivery link for ${order.id} failed`, error);
      }
      await fail(failureWords(error, 'text'));
    }
  }

  /**
   * Orders waiting for payment whose links all ran out (or failed) over 2 hours ago, and none is
   * still open, close as not paid: they leave the tablet's queue and the vendor's orders to chase.
   * An order with no link at all (held at the counter, to be paid in cash) is left alone.
   *
   * A delivery whose customer gives their own details and pays by link (17 Dec) may never get a
   * Moolre link: one is only made when they tap Make payment. The text with their page then
   * counts as its link, running out as long after it went as a payment link would.
   */
  async closeUnpaid({
    now = Date.now(),
    onlyTenant,
  }: { now?: number; onlyTenant?: string } = {}): Promise<number> {
    const cutoff = new Date(now - CLOSE_UNPAID_AFTER_MS).toISOString();
    // Tests close only their own business's orders: the test database is shared.
    const ofTenant = onlyTenant ? sql`and o.tenant_id = ${onlyTenant}` : sql``;
    const stale = await withPlatform(this.db, (tx) =>
      tx.execute<{ id: string; tenant_id: string }>(sql`
        select o.id, o.tenant_id from orders o
        where o.deleted_at is null and ${AWAITING} and not o.pay_on_collection ${ofTenant}
          and (exists (select 1 from payment_links l where l.order_id = o.id and l.deleted_at is null)
            or o.delivery_link_sent_at is not null)
          and not exists (select 1 from payment_links l where l.order_id = o.id and l.deleted_at is null
            and l.status in ('QUEUED', 'SENT'))
          and greatest(
            (select max(coalesce(l.expires_at, l.created_at)) from payment_links l
              where l.order_id = o.id and l.deleted_at is null),
            o.delivery_link_sent_at + make_interval(mins => ${this.env.PAYMENT_LINK_MINUTES}::int)
          ) < ${cutoff}::timestamptz
        order by o.id limit 50`),
    );
    let closed = 0;
    for (const row of stale.rows) {
      try {
        if (await this.closeOne(row.tenant_id, row.id)) closed += 1;
      } catch (error) {
        this.report(`Closing unpaid order ${row.id} failed`, error);
      }
    }
    return closed;
  }

  /** Closes one order, checked again under a lock: a payment or a new link may have just come. */
  private async closeOne(tenantId: string, orderId: string): Promise<boolean> {
    return withTenant(this.db, tenantId, async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
      if (!order || order.deletedAt) return false;
      const tenant = await tenantInfo(tx, tenantId);
      if (!isAwaitingPayment(order, tenant.requirePaymentBeforePrep)) return false;
      const [open] = await tx
        .select({ id: paymentLinks.id })
        .from(paymentLinks)
        .where(
          and(
            eq(paymentLinks.orderId, order.id),
            isNull(paymentLinks.deletedAt),
            inArray(paymentLinks.status, ['QUEUED', 'SENT']),
          ),
        )
        .limit(1);
      if (open) return false;

      const ctx: ActingContext = {
        tx,
        tenant,
        device: { id: null, tenantId, locationId: order.locationId, code: '' },
        // Nobody on the staff did this: the order's story shows no name.
        staff: { staffId: null },
        command: { deviceTs: new Date().toISOString() },
      };
      await cancelOrder(ctx, order, NOT_PAID_REASON);
      await recordAudit(tx, {
        tenantId,
        action: 'order.closed_unpaid',
        entityType: 'order',
        entityId: order.id,
        before: { status: order.status },
        after: { status: 'CANCELLED', reason: NOT_PAID_REASON, amount: amountDue(order) },
      });
      return true;
    });
  }

  /** An unexpected failure: logged, and reported to Sentry. */
  private report(message: string, error: unknown) {
    this.logger.error(message, error as Error);
    Sentry.captureException(error);
  }

  private get db() {
    return this.database.db;
  }

  private callbackUrl() {
    return `${this.env.BETTER_AUTH_URL}/api/payments/moolre/callback`;
  }

  private credentials(account: typeof moolreAccounts.$inferSelect | undefined): MoolreAccount {
    if (!account) {
      throw new MoolreError('NOT_CONNECTED', 'No Moolre account for this business', false);
    }
    if (!this.env.SECRETS_KEY) {
      throw new MoolreError('NOT_SET_UP', 'SECRETS_KEY is not set on the server', false);
    }
    return {
      apiUser: account.apiUser,
      publicKey: openSecret(account.publicKey, this.env.SECRETS_KEY),
      accountNumber: account.accountNumber,
      email: account.email,
    };
  }

  private async sendQueued(): Promise<void> {
    const queued = await withPlatform(this.db, (tx) =>
      tx
        .select({ id: paymentLinks.id, tenantId: paymentLinks.tenantId })
        .from(paymentLinks)
        .where(
          and(
            eq(paymentLinks.status, 'QUEUED'),
            or(
              isNull(paymentLinks.checkedAt),
              lt(paymentLinks.checkedAt, new Date(Date.now() - CLAIM_MS)),
            ),
          ),
        )
        .orderBy(asc(paymentLinks.createdAt))
        .limit(20),
    );
    for (const link of queued) await this.send(link.tenantId, link.id);
  }

  /** Makes the link (once) and texts it. Claimed first, so two servers never text it twice. */
  async send(tenantId: string, linkId: string): Promise<void> {
    const claimed = await withTenant(this.db, tenantId, async (tx) => {
      const [link] = await tx
        .update(paymentLinks)
        .set({ attempts: sql`${paymentLinks.attempts} + 1`, checkedAt: new Date() })
        .where(
          and(
            eq(paymentLinks.id, linkId),
            eq(paymentLinks.status, 'QUEUED'),
            or(
              isNull(paymentLinks.checkedAt),
              lt(paymentLinks.checkedAt, new Date(Date.now() - CLAIM_MS)),
            ),
          ),
        )
        .returning();
      if (!link) return null;
      const [order] = await tx.select().from(orders).where(eq(orders.id, link.orderId));
      const [business] = await tx.select({ name: tenants.name }).from(tenants);
      const [account] = await tx.select().from(moolreAccounts);
      return { link, order: order!, business: business!, account };
    });
    if (!claimed) return;
    const { link, order, business, account } = claimed;

    const fail = (failure: string) =>
      withTenant(this.db, tenantId, (tx) =>
        tx
          .update(paymentLinks)
          .set({ status: 'FAILED', failure })
          .where(and(eq(paymentLinks.id, link.id), eq(paymentLinks.status, 'QUEUED'))),
      );

    if (
      order.status === 'CANCELLED' ||
      order.status === 'REFUNDED' ||
      sub(amountDue(order), order.amountPaid) <= 0
    ) {
      await fail('The order was paid or cancelled before the link went out.');
      return;
    }

    let stage: 'link' | 'text' = 'link';
    try {
      const credentials = this.credentials(account);
      let url = link.url;
      if (!url) {
        const created = await this.moolre.createLink(credentials, {
          reference: link.id,
          amount: link.amount,
          callbackUrl: this.callbackUrl(),
          expiresInMinutes: this.env.PAYMENT_LINK_MINUTES,
        });
        url = created.url;
        // Kept at once: if the text fails and is tried again, the same link is sent.
        await withTenant(this.db, tenantId, (tx) =>
          tx
            .update(paymentLinks)
            .set({ url, providerReference: created.reference })
            .where(eq(paymentLinks.id, link.id)),
        );
      }
      stage = 'text';
      await this.moolre.sendSms({
        phone: link.phone,
        message: linkMessage(business.name, order.displayNumber, link.amount, url),
        ref: link.id,
      });
      const sentAt = new Date();
      await withTenant(this.db, tenantId, (tx) =>
        tx
          .update(paymentLinks)
          .set({
            status: 'SENT',
            failure: null,
            sentAt,
            expiresAt: new Date(sentAt.getTime() + this.env.PAYMENT_LINK_MINUTES * 60_000),
          })
          .where(and(eq(paymentLinks.id, link.id), eq(paymentLinks.status, 'QUEUED'))),
      );
    } catch (error) {
      // A temporary problem: the claim lapses and a later round tries again, same reference.
      if (error instanceof MoolreError && error.retryable && link.attempts < MAX_ATTEMPTS) return;
      if (error instanceof MoolreError) {
        this.logger.warn(
          `Payment link ${link.id}: ${stage} failed, ${error.code} ${error.message}`,
        );
      } else {
        this.report(`Payment link ${link.id} failed`, error);
      }
      await fail(failureWords(error, stage));
    }
  }

  /**
   * Makes the Moolre link for an online customer, who is sent straight to it: no text message.
   * The link was saved QUEUED with `checkedAt` set, so the background sender leaves it alone
   * while this runs. If Moolre can't be reached it stays QUEUED, and the sender texts it later.
   * The failure words are for the customer; the link keeps the staff-facing reason.
   */
  async openForCustomer(
    tenantId: string,
    linkId: string,
    redirectUrl?: string,
  ): Promise<{ url: string } | { failure: string }> {
    const { link, account } = await withTenant(this.db, tenantId, async (tx) => {
      const [found] = await tx.select().from(paymentLinks).where(eq(paymentLinks.id, linkId));
      const [moolre] = await tx.select().from(moolreAccounts);
      return { link: found, account: moolre };
    });
    if (!link) return { failure: "The payment couldn't be started. Try again." };

    try {
      const created = await this.moolre.createLink(this.credentials(account), {
        reference: link.id,
        amount: link.amount,
        callbackUrl: this.callbackUrl(),
        expiresInMinutes: this.env.PAYMENT_LINK_MINUTES,
        ...(redirectUrl ? { redirectUrl } : {}),
      });
      const sentAt = new Date();
      await withTenant(this.db, tenantId, (tx) =>
        tx
          .update(paymentLinks)
          .set({
            url: created.url,
            providerReference: created.reference,
            status: 'SENT',
            failure: null,
            sentAt,
            expiresAt: new Date(sentAt.getTime() + this.env.PAYMENT_LINK_MINUTES * 60_000),
          })
          .where(and(eq(paymentLinks.id, link.id), eq(paymentLinks.status, 'QUEUED'))),
      );
      return { url: created.url };
    } catch (error) {
      if (error instanceof MoolreError && error.retryable) {
        return { failure: "The payment page couldn't be opened just now. Try again in a minute." };
      }
      if (!(error instanceof MoolreError)) this.report(`Payment link ${link.id} failed`, error);
      await withTenant(this.db, tenantId, (tx) =>
        tx
          .update(paymentLinks)
          .set({ status: 'FAILED', failure: failureWords(error) })
          .where(and(eq(paymentLinks.id, link.id), eq(paymentLinks.status, 'QUEUED'))),
      );
      return { failure: "The store can't take payments online right now. Call the store." };
    }
  }

  private async checkOpen(): Promise<void> {
    const open = await withPlatform(this.db, (tx) =>
      tx
        .select({ id: paymentLinks.id, tenantId: paymentLinks.tenantId })
        .from(paymentLinks)
        .where(
          and(
            eq(paymentLinks.status, 'SENT'),
            or(
              isNull(paymentLinks.checkedAt),
              lt(paymentLinks.checkedAt, new Date(Date.now() - CHECK_EVERY_MS)),
            ),
          ),
        )
        .limit(50),
    );
    for (const link of open) await this.verify(link.tenantId, link.id);
  }

  /** Asks Moolre whether the link was paid, and records the money if it was. */
  async verify(tenantId: string, linkId: string): Promise<Outcome> {
    const { link, account } = await withTenant(this.db, tenantId, async (tx) => {
      const [found] = await tx
        .update(paymentLinks)
        .set({ checkedAt: new Date() })
        .where(eq(paymentLinks.id, linkId))
        .returning();
      const [moolre] = await tx.select().from(moolreAccounts);
      return { link: found, account: moolre };
    });
    if (!link) return 'UNKNOWN';
    if (link.status === 'PAID') return 'PAID';

    let status;
    try {
      status = await this.moolre.paymentStatus(this.credentials(account), link.id);
    } catch (error) {
      this.logger.warn(`Couldn't check payment link ${link.id}: ${(error as Error).message}`);
      return 'UNKNOWN';
    }
    if (status?.state === 'PAID') {
      await this.confirm(tenantId, link.id, status.amount ?? link.amount, status.transactionId);
      return 'PAID';
    }
    if (
      link.status === 'SENT' &&
      link.expiresAt &&
      Date.now() > link.expiresAt.getTime() + EXPIRY_GRACE_MS
    ) {
      await withTenant(this.db, tenantId, (tx) =>
        tx
          .update(paymentLinks)
          .set({ status: 'EXPIRED', failure: 'Not paid in time. Send a new link.' })
          .where(and(eq(paymentLinks.id, link.id), eq(paymentLinks.status, 'SENT'))),
      );
      return 'EXPIRED';
    }
    return status?.state ?? 'PENDING';
  }

  /**
   * Records the money once Moolre confirms it. The order is paid, and with pay before prep it
   * goes to the kitchen. Safe to call twice: a paid link is left alone.
   */
  async confirm(
    tenantId: string,
    linkId: string,
    amount: Pesewas,
    transactionId: string | null,
  ): Promise<void> {
    await withTenant(this.db, tenantId, async (tx) => {
      const [link] = await tx
        .select()
        .from(paymentLinks)
        .where(eq(paymentLinks.id, linkId))
        .for('update');
      if (!link || link.status === 'PAID') return;
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, link.orderId))
        .for('update');
      if (!order) return;

      const now = new Date();
      const paymentId = ulid();
      const ctx: HandlerContext = {
        tx,
        tenant: await tenantInfo(tx, tenantId),
        // No tablet for an online order's link.
        device: {
          id: link.deviceId ?? order.deviceId,
          tenantId,
          locationId: order.locationId,
          code: '',
        },
        staff: { staffId: link.requestedBy, role: 'STAFF', capabilities: new Set() },
        command: { deviceTs: now.toISOString() },
      };

      await tx.insert(payments).values({
        id: paymentId,
        tenantId,
        orderId: order.id,
        method: 'LINK',
        status: 'CONFIRMED',
        amount,
        collectedBy: link.requestedBy,
        deviceId: link.deviceId,
        createdAtDevice: now,
      });
      const amountPaid = await addToAmountPaid(ctx, order.id, amount);
      await startPrepIfPaid(ctx, order, amountPaid);
      await tx
        .update(paymentLinks)
        .set({ status: 'PAID', paidAt: now, paymentId, failure: null })
        .where(eq(paymentLinks.id, link.id));
      await recordAudit(tx, {
        tenantId,
        actorPlatform: 'moolre',
        action: 'payment.recorded',
        entityType: 'payment',
        entityId: paymentId,
        after: { orderId: order.id, method: 'LINK', amount, linkId: link.id, transactionId },
      });
    });
  }

  /** Stores a Moolre callback exactly as it came, before anything acts on it. */
  async record(payload: unknown, sourceIp: string | null) {
    const data = (payload as { data?: { externalref?: unknown } } | null)?.data;
    const reference = typeof data?.externalref === 'string' ? data.externalref : null;
    const [link] = reference
      ? await withPlatform(this.db, (tx) =>
          tx
            .select({ id: paymentLinks.id, tenantId: paymentLinks.tenantId })
            .from(paymentLinks)
            .where(eq(paymentLinks.id, reference)),
        )
      : [];
    const eventId = ulid();
    await withPlatform(this.db, (tx) =>
      tx.insert(providerEvents).values({
        id: eventId,
        tenantId: link?.tenantId ?? null,
        provider: 'MOOLRE',
        reference,
        sourceIp,
        payload: payload ?? {},
      }),
    );
    if (sourceIp && !MOOLRE_CALLBACK_IPS.has(sourceIp)) {
      this.logger.warn(`Moolre callback from an unexpected address: ${sourceIp}`);
    }
    return { eventId, link: link ?? null };
  }

  /** Checks the payment a callback mentions with Moolre, in the background. */
  process(event: { eventId: string; link: { id: string; tenantId: string } | null }): void {
    const work = (async () => {
      const outcome = event.link
        ? await this.verify(event.link.tenantId, event.link.id)
        : 'UNKNOWN';
      await withPlatform(this.db, (tx) =>
        tx
          .update(providerEvents)
          .set({ processedAt: new Date(), outcome: event.link ? outcome : 'UNKNOWN_REFERENCE' })
          .where(eq(providerEvents.id, event.eventId)),
      );
    })().catch((error: unknown) => this.report(`Moolre callback ${event.eventId} failed`, error));
    this.pending.add(work);
    void work.finally(() => this.pending.delete(work));
  }
}
