import { describe, expect, it } from 'vitest';
import {
  MAX_COMMANDS_PER_PUSH,
  syncCommandSchema,
  syncPushRequestSchema,
  type SyncCommandInput,
} from './sync-commands.js';

// Fixed, valid ULIDs for readable tests.
const ID = {
  cmd: '01JZ0000000000000000000001',
  staff: '01JZ0000000000000000000002',
  order: '01JZ0000000000000000000003',
  line: '01JZ0000000000000000000004',
  item: '01JZ0000000000000000000005',
  shift: '01JZ0000000000000000000006',
  payment: '01JZ0000000000000000000007',
};

function envelope<T extends SyncCommandInput['type']>(type: T) {
  return {
    id: ID.cmd,
    deviceSeq: 1,
    deviceTs: '2026-09-10T12:00:00+00:00',
    staffId: ID.staff,
    type,
  };
}

const walkIn = {
  ...envelope('order.create'),
  payload: {
    orderId: ID.order,
    displayNumber: '014',
    businessDate: '2026-09-10',
    source: 'POS',
    type: 'DINE_IN',
    lines: [{ lineId: ID.line, itemId: ID.item, quantity: 2, unitPrice: 4500 }],
  },
} satisfies SyncCommandInput;

const parse = (value: unknown) => syncCommandSchema.safeParse(value);

describe('sync commands', () => {
  it('accepts a dine-in cash order and fills defaults', () => {
    const result = parse(walkIn);
    expect(result.success).toBe(true);
    if (result.success && result.data.type === 'order.create') {
      expect(result.data.payload.lines[0]?.modifiers).toEqual([]);
    }
  });

  it('normalises customer phone numbers', () => {
    const result = parse({
      ...walkIn,
      payload: {
        ...walkIn.payload,
        type: 'PICKUP',
        customer: { phone: '024 123 4567', name: 'Ama' },
      },
    });
    expect(result.success).toBe(true);
    if (result.success && result.data.type === 'order.create') {
      expect(result.data.payload.customer?.phone).toBe('+233241234567');
    }
  });

  it("requires the caller's number for a phone order, and an address and number for delivery", () => {
    const order = (changes: object) =>
      parse({ ...walkIn, payload: { ...walkIn.payload, ...changes } }).success;
    const address = { address: 'Osu, near the Shell', fee: 1500 };
    expect(order({ source: 'PHONE', type: 'PICKUP' })).toBe(false);
    expect(order({ source: 'PHONE', type: 'PICKUP', customer: { phone: '0241234567' } })).toBe(
      true,
    );
    expect(order({ type: 'DELIVERY', customer: { phone: '0241234567' } })).toBe(false);
    expect(order({ type: 'DELIVERY', delivery: address })).toBe(false);
    expect(order({ type: 'DELIVERY', customer: { phone: '0241234567' }, delivery: address })).toBe(
      true,
    );
  });

  it('lets the customer give their own delivery details, with the fee left to the rider', () => {
    const order = (delivery: object) =>
      parse({
        ...walkIn,
        payload: {
          ...walkIn.payload,
          type: 'DELIVERY',
          customer: { phone: '0241234567' },
          delivery,
        },
      }).success;
    expect(order({ fee: 0 })).toBe(false);
    expect(order({ fee: 0, detailsFromCustomer: 'LINK' })).toBe(true);
    expect(order({ fee: 0, detailsFromCustomer: 'CASH_ON_DELIVERY', address: 'Osu' })).toBe(true);
    expect(order({ fee: 0, detailsFromCustomer: 'LINK', feeCollectedBy: 'RIDER' })).toBe(true);
    // The customer picks the area, which sets the fee, on their own page.
    expect(order({ fee: 1500, detailsFromCustomer: 'LINK' })).toBe(false);
    expect(order({ fee: 0, detailsFromCustomer: 'LINK', zoneId: ID.item })).toBe(false);
    expect(order({ fee: 0, detailsFromCustomer: 'LINK', feeCollectedBy: 'VENDOR' })).toBe(false);
    expect(order({ fee: 0, detailsFromCustomer: 'BY_PIGEON' })).toBe(false);
  });

  it('changes a delivery with a zone or an area, never both', () => {
    const set = (payload: object) =>
      parse({
        ...envelope('order.set_delivery'),
        payload: { orderId: ID.order, address: 'Osu, by the Shell', fee: 1500, ...payload },
      }).success;
    expect(set({})).toBe(true);
    expect(set({ zoneId: ID.item })).toBe(true);
    expect(set({ area: 'Kasoa', confirm: true })).toBe(true);
    expect(set({ zoneId: ID.item, area: 'Kasoa' })).toBe(false);
    expect(set({ confirm: false })).toBe(false);
    expect(set({ fee: -1 })).toBe(false);
  });

  it('takes delivery-app orders without a customer number', () => {
    for (const source of ['BOLT_FOOD', 'CHOWDECK', 'MENUFINDER', 'RYNO']) {
      expect(
        parse({ ...walkIn, payload: { ...walkIn.payload, source, type: 'PICKUP' } }).success,
      ).toBe(true);
    }
  });

  it('has no WhatsApp or Instagram order source', () => {
    for (const source of ['WHATSAPP', 'INSTAGRAM']) {
      expect(parse({ ...walkIn, payload: { ...walkIn.payload, source } }).success).toBe(false);
    }
  });

  it('rejects fractional or negative money', () => {
    const line = walkIn.payload.lines[0];
    for (const unitPrice of [45.5, -100]) {
      expect(
        parse({ ...walkIn, payload: { ...walkIn.payload, lines: [{ ...line, unitPrice }] } })
          .success,
      ).toBe(false);
    }
  });

  it('rejects cash tendered below the amount', () => {
    const payment = {
      ...envelope('payment.record_cash'),
      payload: { paymentId: ID.payment, orderId: ID.order, shiftId: ID.shift, amount: 9000 },
    };
    expect(parse({ ...payment, payload: { ...payment.payload, tendered: 10_000 } }).success).toBe(
      true,
    );
    expect(parse({ ...payment, payload: { ...payment.payload, tendered: 5000 } }).success).toBe(
      false,
    );
  });

  it('refuses refunds, payouts and discounts from the tablet', () => {
    const refund = {
      ...walkIn,
      type: 'refund.create_cash',
      payload: { orderId: ID.order, amount: 4500, reason: 'Wrong order' },
    };
    expect(parse(refund).success).toBe(false);

    const discounted = {
      ...walkIn,
      payload: { ...walkIn.payload, discount: { kind: 'percent', bps: 1000 } },
    };
    expect(parse(discounted).success).toBe(false);

    const movement = (type: string) => ({
      ...envelope('shift.cash_movement'),
      payload: { movementId: ID.payment, shiftId: ID.shift, type, amount: 2000 },
    });
    expect(parse(movement('PAYOUT')).success).toBe(false);
    expect(parse(movement('DROP')).success).toBe(true);
    expect(parse(movement('PAY_IN')).success).toBe(true);
  });

  it('has no receipt-link or approval commands', () => {
    for (const type of ['receipt.create_link', 'approval.record_offline_code']) {
      expect(parse({ ...walkIn, type }).success).toBe(false);
    }
  });

  it("won't set NEW, CANCELLED or REFUNDED through set_status", () => {
    for (const status of ['NEW', 'CANCELLED', 'REFUNDED']) {
      expect(
        parse({ ...envelope('order.set_status'), payload: { orderId: ID.order, status } }).success,
      ).toBe(false);
    }
    expect(
      parse({ ...envelope('order.set_status'), payload: { orderId: ID.order, status: 'READY' } })
        .success,
    ).toBe(true);
  });

  it('rejects unknown command types and malformed ids', () => {
    expect(parse({ ...walkIn, type: 'order.delete' }).success).toBe(false);
    expect(parse({ ...walkIn, id: 'not-a-ulid' }).success).toBe(false);
  });

  it('limits a push to 50 commands', () => {
    const batch = (n: number) => ({ commands: Array.from({ length: n }, () => walkIn) });
    expect(syncPushRequestSchema.safeParse(batch(MAX_COMMANDS_PER_PUSH)).success).toBe(true);
    expect(syncPushRequestSchema.safeParse(batch(MAX_COMMANDS_PER_PUSH + 1)).success).toBe(false);
    expect(syncPushRequestSchema.safeParse(batch(0)).success).toBe(false);
  });
});
