import { pesewas } from '@brixx/shared';
import { describe, expect, it } from 'vitest';
import { emptyCheckout, ghanaPhone, toDraft } from './checkout';
import type { TicketLine } from './ticket';

const lines: TicketLine[] = [
  {
    lineId: '01JZ0000000000000000000004',
    itemId: '01JZ0000000000000000000005',
    name: 'Jollof rice',
    unitPrice: pesewas(3500),
    modifiers: [],
    quantity: 1,
  },
];

describe('checking an order before it is saved', () => {
  it('takes dine-in and pickup with no number, but needs one for a payment link', () => {
    expect(toDraft(emptyCheckout('DINE_IN'), lines, false)).toMatchObject({
      source: 'POS',
      type: 'DINE_IN',
    });
    expect(toDraft(emptyCheckout('PICKUP'), lines, false)).toMatchObject({
      source: 'POS',
      type: 'PICKUP',
    });
    expect(() => toDraft(emptyCheckout('PICKUP'), lines, true)).toThrow(/customer's number/);
    expect(
      toDraft({ ...emptyCheckout('PICKUP'), phone: '24 123 4567', name: ' Kofi ' }, lines, true)
        .customer,
    ).toEqual({ phone: '+233241234567', name: 'Kofi' });
  });

  it('sends a delivery to the customer to finish, by link or cash on delivery', () => {
    expect(() => toDraft({ ...emptyCheckout('DELIVERY'), address: 'Osu' }, lines, false)).toThrow(
      /delivery link goes there/,
    );
    const delivery = { ...emptyCheckout('DELIVERY'), phone: '0241234567' };
    // No address is fine: the customer gives it on their page.
    expect(toDraft(delivery, lines, true)).toMatchObject({
      source: 'POS',
      type: 'DELIVERY',
      delivery: { fee: 0, feeCollectedBy: 'RIDER', detailsFromCustomer: 'LINK' },
    });
    expect(toDraft(delivery, lines, true).delivery).not.toHaveProperty('address');
    expect(toDraft({ ...delivery, address: ' Osu, by the Shell ' }, lines, false)).toMatchObject({
      delivery: { address: 'Osu, by the Shell', detailsFromCustomer: 'CASH_ON_DELIVERY' },
    });
  });

  it('refuses a number that is not Ghanaian, and an empty order', () => {
    expect(ghanaPhone('024 123 4567')).toBe('+233241234567');
    expect(ghanaPhone('12345')).toBeNull();
    expect(() => toDraft({ ...emptyCheckout('PICKUP'), phone: '12345' }, lines, false)).toThrow(
      /Ghanaian/,
    );
    expect(() => toDraft(emptyCheckout('PICKUP'), [], false)).toThrow(/Add something/);
  });
});
