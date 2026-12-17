import { normalizeGhanaPhone, pesewas, type OrderType } from '@brixx/shared';
import type { OrderDraft } from './actions';
import type { TicketLine } from './ticket';

/** Who the order is for, as the payment sheet collects it, before the order is saved. */
export interface Checkout {
  /** Dine-in, pickup or delivery. */
  type: OrderType;
  phone: string;
  name: string;
  /**
   * A delivery's address, if the caller gave it: only a first guess, which the customer confirms
   * or changes on their own page, where they also pick the area that sets the rider's fee.
   */
  address: string;
}

/** What the payment sheet asks for before a link goes out. */
export type LinkDetails = Pick<Checkout, 'phone' | 'name' | 'address'>;

export const emptyCheckout = (type: OrderType): Checkout => ({
  type,
  phone: '',
  name: '',
  address: '',
});

/** A Ghanaian number as customers are keyed (+233…): "24 123 4567" and "024 123 4567" both work. */
export function ghanaPhone(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  return normalizeGhanaPhone(digits.length === 9 ? `0${digits}` : value);
}

/**
 * The order to save, or an error saying what's missing. Every order is typed in at the counter,
 * a phone call's too. A payment link needs the customer's number, and so does a delivery.
 *
 * A delivery is always one the customer finishes themselves (17 Dec, user decision): they're
 * texted a page to pick their area and confirm the address, then pay by link (`paidByLink`) or
 * confirm cash on delivery. The rider collects the delivery fee and keeps it.
 */
export function toDraft(checkout: Checkout, lines: TicketLine[], paidByLink: boolean): OrderDraft {
  if (!lines.length) throw new Error('Add something to the order first');
  const typed = checkout.phone.trim();
  const phone = typed ? ghanaPhone(typed) : null;
  if (typed && !phone) throw new Error("That isn't a Ghanaian phone number");

  const delivery = checkout.type === 'DELIVERY';
  if (!phone && (paidByLink || delivery)) {
    throw new Error(
      delivery
        ? "Add the customer's number: their delivery link goes there"
        : "Add the customer's number: the payment link goes there",
    );
  }
  const name = checkout.name.trim();
  const customer = phone ? { phone, ...(name ? { name } : {}) } : undefined;

  if (delivery) {
    const address = checkout.address.trim();
    return {
      source: 'POS',
      type: 'DELIVERY',
      lines,
      customer,
      delivery: {
        ...(address ? { address } : {}),
        fee: pesewas(0),
        feeCollectedBy: 'RIDER',
        detailsFromCustomer: paidByLink ? 'LINK' : 'CASH_ON_DELIVERY',
      },
    };
  }
  return { source: 'POS', type: checkout.type, lines, customer };
}
