import { randomBytes } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  deliveryZones,
  eq,
  moolreAccounts,
  orders,
  paymentLinks,
  withTenant,
  type Database,
} from '@brixx/db';
import type { Pesewas } from '@brixx/shared';
import request from 'supertest';
import { ulid } from 'ulid';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type DatabaseHandle } from '../database/database.module';
import { removeVendors, seedMenu, setUpVendor, type Vendor } from '../test/fixtures';
import { syncClient } from '../test/sync-client';
import { createTestApp, hasDatabase, testEnv } from '../test/test-app';
import type { LinkInput, MoolreAccount, MoolreApi, PaymentStatus } from './moolre';
import { PaymentLinks } from './payment-links.service';
import { sealSecret } from './secrets';

/** A pretend Moolre: remembers what it was asked, and answers what the test tells it to. */
class FakeMoolre implements MoolreApi {
  readonly links: LinkInput[] = [];
  readonly texts: { phone: string; message: string }[] = [];
  status: PaymentStatus | null = null;

  async createLink(_account: MoolreAccount, input: LinkInput) {
    this.links.push(input);
    return { url: `https://pos.moolre.com/${input.reference}`, reference: `m-${input.reference}` };
  }

  async paymentStatus() {
    return this.status;
  }

  async sendSms(input: { phone: string; message: string }) {
    this.texts.push({ phone: input.phone, message: input.message });
  }
}

/**
 * A delivery taken at the counter whose customer gives their own details on the order's page
 * (17 Dec, user decision), end to end against Neon with a pretend Moolre. As with payment links,
 * the sender only ever runs for this test's own business.
 */
describe.skipIf(!hasDatabase())('delivery details from the customer (against Neon)', () => {
  const secretsKey = randomBytes(32).toString('base64url');
  const moolre = new FakeMoolre();
  const today = new Date().toISOString().slice(0, 10); // Africa/Accra is UTC
  const osu = ulid();
  let app: NestExpressApplication;
  let db: Database;
  let links: PaymentLinks;
  let vendor: Vendor;
  let menu: Awaited<ReturnType<typeof seedMenu>>;
  let sync: ReturnType<typeof syncClient>;

  const inTenant = <T>(fn: Parameters<typeof withTenant<T>>[2]) =>
    withTenant(db, vendor.tenantId, fn);
  const server = () => request(app.getHttpServer());

  const delivery = (displayNumber: string, pay: 'LINK' | 'CASH_ON_DELIVERY', address?: string) =>
    sync.command('order.create', {
      orderId: ulid(),
      displayNumber,
      businessDate: today,
      source: 'POS',
      type: 'DELIVERY',
      customer: { phone: '024 765 4321', name: 'Kojo' },
      delivery: { fee: 0, detailsFromCustomer: pay, ...(address ? { address } : {}) },
      lines: [{ lineId: ulid(), itemId: menu.jollof, quantity: 2, unitPrice: 4500 }],
    });

  const orderRow = async (orderId: string) =>
    (await inTenant((tx) => tx.select().from(orders).where(eq(orders.id, orderId))))[0]!;

  beforeAll(async () => {
    app = await createTestApp(
      { ...testEnv(), SECRETS_KEY: secretsKey, RUN_PAYMENT_LINKS: false },
      { moolre },
    );
    db = app.get<DatabaseHandle>(DATABASE).db;
    links = app.get(PaymentLinks);
    vendor = await setUpVendor(app.getHttpServer(), 'Kojo');
    menu = await seedMenu(app, vendor.tenantId, today);
    sync = syncClient(app.getHttpServer(), vendor);
    await inTenant(async (tx) => {
      await tx.insert(moolreAccounts).values({
        tenantId: vendor.tenantId,
        apiUser: 'kojo',
        publicKey: sealSecret('pk_test_kojo', secretsKey),
        accountNumber: '100000100003',
        email: 'kojo@example.com',
      });
      await tx
        .insert(deliveryZones)
        .values({ id: osu, tenantId: vendor.tenantId, name: 'Osu', fee: 1500 as Pesewas });
    });
  });

  afterAll(async () => {
    await links.settle();
    await removeVendors(app, [vendor]);
    await app.close();
  });

  let orderId: string;
  let token: string;

  it('waits for the customer, texts them their page, and keeps the kitchen out of it', async () => {
    const order = delivery('A1', 'LINK', 'Osu, near the Shell');
    orderId = order.payload.orderId;
    expect(await sync.pushOne(order)).toMatchObject({ status: 'APPLIED' });

    const saved = await orderRow(orderId);
    expect(saved).toMatchObject({
      deliveryDetailsStatus: 'WAITING',
      deliveryAddress: 'Osu, near the Shell',
      deliveryFee: 0,
      deliveryFeeCollectedBy: 'RIDER',
      payOnCollection: false,
      total: 9000,
    });
    token = saved.trackToken!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);

    await links.sendDeliveryLink(vendor.tenantId, orderId);
    await links.sendDeliveryLink(vendor.tenantId, orderId); // sent once
    expect(moolre.texts).toHaveLength(1);
    expect(moolre.texts[0]).toMatchObject({ phone: '+233247654321' });
    expect(moolre.texts[0]!.message).toMatch(
      new RegExp(`: add your delivery details and pay for order A1: \\S+/o/${token}$`),
    );
    expect((await orderRow(orderId)).deliveryLinkSentAt).not.toBeNull();

    // Paid or not, it can't start before the customer's details are in.
    expect(
      await sync.pushOne(
        sync.command('order.set_status', { orderId, status: 'PREPARING' as const }),
      ),
    ).toMatchObject({ status: 'REJECTED', error: { code: 'AWAITING_DELIVERY_DETAILS' } });
  });

  it("shows the customer their order with the store's areas, and won't take payment yet", async () => {
    const page = await server().get(`/api/public/orders/${token}`).expect(200);
    expect(page.body).toMatchObject({
      number: 'A1',
      type: 'DELIVERY',
      deliveryDetails: 'WAITING',
      deliveryAddress: 'Osu, near the Shell',
      riderKeepsFee: true,
      amountDue: 9000,
      zones: [{ id: osu, name: 'Osu', fee: 1500 }],
    });
    await server().post(`/api/public/orders/${token}/pay`).expect(409);
  });

  it('takes their area and address once, then locks them; the link is for the food only', async () => {
    await server()
      .post(`/api/public/orders/${token}/delivery`)
      .send({ zoneId: osu, area: 'Osu', address: 'x' })
      .expect(400);
    const confirmed = await server()
      .post(`/api/public/orders/${token}/delivery`)
      .send({ zoneId: osu, address: 'Osu, the blue gate behind the Shell' })
      .expect(200);
    expect(confirmed.body).toMatchObject({
      deliveryDetails: 'CONFIRMED',
      deliveryAddress: 'Osu, the blue gate behind the Shell',
      deliveryFee: 1500,
      total: 10_500,
      amountDue: 9000,
      zones: [],
    });
    await server()
      .post(`/api/public/orders/${token}/delivery`)
      .send({ area: 'Kasoa', address: 'Somewhere else' })
      .expect(409);

    const paying = await server().post(`/api/public/orders/${token}/pay`).expect(200);
    const [link] = await inTenant((tx) =>
      tx.select().from(paymentLinks).where(eq(paymentLinks.orderId, orderId)),
    );
    expect(paying.body.payUrl).toBe(`https://pos.moolre.com/${link!.id}`);
    expect(link).toMatchObject({ amount: 9000, phone: '+233247654321', deviceId: vendor.deviceId });
    expect(moolre.links.at(-1)).toMatchObject({ amount: 9000 });
    expect(moolre.links.at(-1)!.redirectUrl).toMatch(new RegExp(`/o/${token}$`));

    moolre.status = { state: 'PAID', amount: 9000 as Pesewas, transactionId: 't-1' };
    expect(await links.verify(vendor.tenantId, link!.id)).toBe('PAID');
    expect((await orderRow(orderId)).status).toBe('PREPARING');
  });

  it("lets staff change the details after the customer calls, without touching what's paid", async () => {
    expect(
      await sync.pushOne(
        sync.command('order.set_delivery', {
          orderId,
          address: 'Labone, by the pharmacy',
          area: 'Labone',
          fee: 2000,
        }),
      ),
    ).toMatchObject({ status: 'APPLIED', result: { total: 11_000 } });
    expect(await orderRow(orderId)).toMatchObject({
      deliveryAddress: 'Labone, by the pharmacy',
      deliveryZoneId: null,
      deliveryArea: 'Labone',
      deliveryFee: 2000,
      amountPaid: 9000,
      status: 'PREPARING',
    });
    // Nothing left to send: the details are in and the food is paid.
    expect(await sync.pushOne(sync.command('order.send_delivery_link', { orderId }))).toMatchObject(
      { status: 'REJECTED', error: { code: 'NOTHING_TO_SEND' } },
    );
  });

  it('sends cash on delivery to the kitchen once confirmed, with the fee left to staff for "Other"', async () => {
    const order = delivery('A2', 'CASH_ON_DELIVERY');
    const cashId = order.payload.orderId;
    await sync.pushOne(order);
    const saved = await orderRow(cashId);
    expect(saved).toMatchObject({ payOnCollection: true, deliveryAddress: null });

    await links.sendDeliveryLink(vendor.tenantId, cashId);
    expect(moolre.texts.at(-1)!.message).toContain(': confirm your delivery details for order A2:');

    const page = await server()
      .post(`/api/public/orders/${saved.trackToken}/delivery`)
      .send({ area: 'Kasoa', address: 'Kasoa, opposite the lorry station' })
      .expect(200);
    expect(page.body).toMatchObject({
      deliveryDetails: 'CONFIRMED',
      deliveryArea: 'Kasoa',
      deliveryFeePending: true,
      deliveryFee: 0,
      status: 'CONFIRMED',
    });
    await server().post(`/api/public/orders/${saved.trackToken}/pay`).expect(400);
    expect(
      await sync.pushOne(
        sync.command('order.set_status', { orderId: cashId, status: 'PREPARING' as const }),
      ),
    ).toMatchObject({ status: 'APPLIED' });

    await sync.pushOne(
      sync.command('order.set_delivery', {
        orderId: cashId,
        address: 'Kasoa, opposite the lorry station',
        area: 'Kasoa',
        fee: 3000,
      }),
    );
    expect(await orderRow(cashId)).toMatchObject({ deliveryFee: 3000, deliveryFeePending: false });
  });

  it('lets staff confirm for a customer who can’t open the page, and text it again', async () => {
    const order = delivery('A3', 'CASH_ON_DELIVERY');
    const id = order.payload.orderId;
    await sync.pushOne(order);
    await links.sendDeliveryLink(vendor.tenantId, id);
    const before = moolre.texts.length;

    expect(
      await sync.pushOne(sync.command('order.send_delivery_link', { orderId: id })),
    ).toMatchObject({ status: 'APPLIED' });
    await links.sendDeliveryLink(vendor.tenantId, id);
    expect(moolre.texts).toHaveLength(before + 1);

    await sync.pushOne(
      sync.command('order.set_delivery', {
        orderId: id,
        address: 'Osu, read out on the phone',
        zoneId: osu,
        fee: 1500,
        confirm: true,
      }),
    );
    expect(await orderRow(id)).toMatchObject({
      deliveryDetailsStatus: 'CONFIRMED',
      deliveryZoneId: osu,
    });
  });

  it("closes a link delivery that's never paid, as long after its text as a link would", async () => {
    const order = delivery('A4', 'LINK');
    const id = order.payload.orderId;
    await sync.pushOne(order);
    await links.sendDeliveryLink(vendor.tenantId, id);
    const cash = delivery('A5', 'CASH_ON_DELIVERY');
    await sync.pushOne(cash);
    await links.sendDeliveryLink(vendor.tenantId, cash.payload.orderId);

    // Still within the link's hour and the two hours after it.
    expect(await links.closeUnpaid({ onlyTenant: vendor.tenantId })).toBe(0);
    const later = Date.now() + 4 * 60 * 60_000;
    expect(await links.closeUnpaid({ now: later, onlyTenant: vendor.tenantId })).toBe(1);
    expect((await orderRow(id)).status).toBe('CANCELLED');
    // Cash on delivery stays open until staff cancel it.
    expect((await orderRow(cash.payload.orderId)).status).toBe('CONFIRMED');
  });
});
