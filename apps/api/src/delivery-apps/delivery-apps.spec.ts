import type { NestExpressApplication } from '@nestjs/platform-express';
import { auditEvents, eq, withTenant, type Database } from '@brixx/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type DatabaseHandle } from '../database/database.module';
import { removeVendors, seedMenu, setUpVendor, type Vendor } from '../test/fixtures';
import { createTestApp, hasDatabase, testEnv } from '../test/test-app';

describe.skipIf(!hasDatabase())('delivery apps (against Neon)', () => {
  let app: NestExpressApplication;
  let db: Database;
  let vendor: Vendor;
  let ids: Awaited<ReturnType<typeof seedMenu>>;
  const today = new Date().toISOString().slice(0, 10);

  const asOwner = (req: request.Test) =>
    req.set('Authorization', `Bearer ${vendor.session}`).set('x-tenant-id', vendor.tenantId);
  const server = () => app.getHttpServer();
  const apps = async () =>
    (await asOwner(request(server()).get('/api/delivery-apps')).expect(200)).body.apps as {
      platform: string;
      status: string;
      storeRef: string | null;
      commission: { rateBps: number | null; flatAmount: number | null };
      priced: { set: number; of: number };
      week: { orders: number; sales: number | null };
    }[];
  const appOf = async (platform: string) => (await apps()).find((a) => a.platform === platform)!;
  const prices = async (path: string) =>
    (await asOwner(request(server()).get(`/api/delivery-apps/${path}/prices`)).expect(200)).body
      .lines as { itemId: string; itemName: string; menuPrice: number; appPrice: number | null }[];

  beforeAll(async () => {
    app = await createTestApp(testEnv());
    db = app.get<DatabaseHandle>(DATABASE).db;
    vendor = await setUpVendor(server(), 'Efua');
    ids = await seedMenu(app, vendor.tenantId, today);
  });

  afterAll(async () => {
    await removeVendors(app, [vendor]);
    await app.close();
  });

  it('lists every delivery app, none connected yet', async () => {
    const list = await apps();
    expect(list.map((a) => a.platform)).toEqual(['BOLT_FOOD', 'CHOWDECK', 'MENUFINDER', 'RYNO']);
    for (const each of list) {
      expect(each).toMatchObject({
        status: 'NOT_CONNECTED',
        storeRef: null,
        commission: { rateBps: null, flatAmount: null },
        priced: { set: 0, of: 2 },
        week: { orders: 0, sales: 0 },
      });
    }
  });

  it('asks Brixx to connect an app, once', async () => {
    const path = '/api/delivery-apps/bolt-food/link';
    await asOwner(request(server()).put(path)).send({ storeRef: 'Efua Osu' }).expect(204);
    await asOwner(request(server()).put(path)).send({ storeRef: 'Efua Osu' }).expect(204);
    expect(await appOf('BOLT_FOOD')).toMatchObject({ status: 'REQUESTED', storeRef: 'Efua Osu' });

    const audited = await withTenant(db, vendor.tenantId, (tx) =>
      tx.select().from(auditEvents).where(eq(auditEvents.action, 'delivery_app.requested')),
    );
    expect(audited).toHaveLength(1);
  });

  it('refuses an app it doesn’t know and a store name too short', async () => {
    await asOwner(request(server()).put('/api/delivery-apps/glovo/link'))
      .send({ storeRef: 'Efua Osu' })
      .expect(404);
    await asOwner(request(server()).put('/api/delivery-apps/ryno/link'))
      .send({ storeRef: 'E' })
      .expect(400);
  });

  it('sets an app’s prices line by line, and clears them', async () => {
    const path = '/api/delivery-apps/MENUFINDER/prices';
    await asOwner(request(server()).put(path))
      .send({ prices: [{ itemId: ids.jollof, variantId: null, price: 5200 }] })
      .expect(204);
    const lines = await prices('menufinder');
    expect(lines.map((l) => [l.itemName, l.menuPrice, l.appPrice])).toEqual([
      ['Jollof rice', 4500, 5200],
      ['Sobolo', 1000, null],
    ]);
    expect((await appOf('MENUFINDER')).priced).toEqual({ set: 1, of: 2 });
    // Other apps keep the menu price.
    expect((await prices('bolt-food')).every((l) => l.appPrice === null)).toBe(true);

    await asOwner(request(server()).put(path))
      .send({ prices: [{ itemId: ids.jollof, variantId: null, price: null }] })
      .expect(204);
    expect((await prices('menufinder'))[0]!.appPrice).toBeNull();
  });

  it('keeps an app’s prices when the item editor leaves that app out', async () => {
    await asOwner(request(server()).put('/api/delivery-apps/ryno/prices'))
      .send({ prices: [{ itemId: ids.sobolo, variantId: null, price: 1200 }] })
      .expect(204);
    // The item editor sends only the prices it shows.
    await asOwner(request(server()).put(`/api/menu/items/${ids.sobolo}`))
      .send({
        categoryId: null,
        name: 'Sobolo',
        price: 1000,
        station: 'DRINKS',
        variants: [],
        groups: [],
        channelPrices: { BOLT_FOOD: 1100, CHOWDECK: null },
      })
      .expect(200);
    const sobolo = (lines: Awaited<ReturnType<typeof prices>>) =>
      lines.find((l) => l.itemId === ids.sobolo)!.appPrice;
    expect(sobolo(await prices('ryno'))).toBe(1200);
    expect(sobolo(await prices('bolt-food'))).toBe(1100);
  });

  it('refuses a price for something not on the menu', async () => {
    await asOwner(request(server()).put('/api/delivery-apps/ryno/prices'))
      .send({ prices: [{ itemId: ids.jollofStock, variantId: null, price: 100 }] })
      .expect(400);
  });

  it('saves and clears an app’s commission', async () => {
    const path = '/api/delivery-apps/chowdeck/commission';
    await asOwner(request(server()).put(path)).send({ rateBps: 1500, flatAmount: 200 }).expect(204);
    expect((await appOf('CHOWDECK')).commission).toEqual({ rateBps: 1500, flatAmount: 200 });
    await asOwner(request(server()).put(path))
      .send({ rateBps: null, flatAmount: null })
      .expect(204);
    expect((await appOf('CHOWDECK')).commission).toEqual({ rateBps: null, flatAmount: null });
  });

  it('cancels a request', async () => {
    const path = '/api/delivery-apps/bolt-food/link';
    await asOwner(request(server()).delete(path)).expect(204);
    expect((await appOf('BOLT_FOOD')).status).toBe('NOT_CONNECTED');
    await asOwner(request(server()).delete(path)).expect(404);
  });
});
