import { pesewas, type OrderSource, type OrderStatus } from '@brixx/shared';
import { describe, expect, it } from 'vitest';
import { canActOn, prepStop, waitingToAccept } from './incoming';

const order = (
  source: OrderSource,
  status: OrderStatus,
  paid = 0,
  extra: { on_hold?: number; pay_on_collection?: number } = {},
) => ({
  id: `${source}-${status}-${paid}`,
  source,
  status,
  on_hold: extra.on_hold ?? 0,
  pay_on_collection: extra.pay_on_collection ?? 0,
  total: pesewas(5000),
  delivery_fee: pesewas(0),
  delivery_fee_collected_by: null,
  amount_paid: pesewas(paid),
});

describe('orders waiting to be accepted', () => {
  it('shows a new delivery-app order before it is paid, since the platform pays on accept', () => {
    expect(canActOn(order('BOLT_FOOD', 'NEW'), true)).toBe(true);
    expect(canActOn(order('CHOWDECK', 'NEW'), true)).toBe(true);
    expect(canActOn(order('MENUFINDER', 'NEW'), true)).toBe(true);
    expect(canActOn(order('RYNO', 'NEW'), true)).toBe(true);
  });

  it('waits for an online order paid online to be paid first', () => {
    expect(canActOn(order('STOREFRONT', 'NEW'), true)).toBe(false);
    expect(canActOn(order('STOREFRONT', 'NEW', 5000), true)).toBe(true);
    expect(canActOn(order('STOREFRONT', 'NEW', 0, { pay_on_collection: 1 }), true)).toBe(true);
  });

  it('leaves out counter orders, held ones and those already accepted', () => {
    const list = [
      order('POS', 'NEW', 5000),
      order('BOLT_FOOD', 'NEW', 0, { on_hold: 1 }),
      order('BOLT_FOOD', 'CONFIRMED', 5000),
      order('CHOWDECK', 'NEW'),
    ];
    expect(waitingToAccept(list, true).map((o) => o.source)).toEqual(['CHOWDECK']);
  });
});

describe('prep time stops', () => {
  it('rounds to five minutes between 5 and 60', () => {
    expect(prepStop(12)).toBe(10);
    expect(prepStop(13)).toBe(15);
    expect(prepStop(1)).toBe(5);
    expect(prepStop(90)).toBe(60);
  });
});
