'use server';

import { headers } from 'next/headers';
import {
  OFFLINE,
  api,
  fetchStore,
  messageOf,
  type PlaceOrderBody,
  type TrackedOrder,
} from '../lib/api';
import type { CartLine } from '../lib/cart';
import { chatTurn, type ChatMessage, type ChatResult } from '../lib/chat';
import type { Visit } from '../lib/visit';

/**
 * What the customer's browser asks the storefront's server to do. Each passes the request on to
 * the public API and answers with the result, or with words saying what went wrong: nothing is
 * thrown, so the page can show the message.
 */
type Failed = { ok: false; message: string };

/** The visit as the API takes it: with which app the page is open in, from this request. */
async function visitWithAgent(visit: Visit) {
  const userAgent = (await headers()).get('user-agent')?.slice(0, 500);
  return { ...visit, ...(userAgent ? { userAgent } : {}) };
}

/** Counts a visit to the store. Never fails the page: a visit that can't be counted isn't. */
export async function recordVisit(slug: string, visit: Visit): Promise<void> {
  try {
    await api.POST('/api/public/stores/{slug}/visits', {
      params: { path: { slug } },
      body: await visitWithAgent(visit),
    });
  } catch {
    // Not counted; the order placed in it still names the visit.
  }
}

export async function placeOrder(
  slug: string,
  body: Omit<PlaceOrderBody, 'visit'>,
  visit: Visit | null,
): Promise<
  | { ok: true; token: string; number: string; payUrl: string | null; payProblem: string | null }
  | Failed
> {
  try {
    const { data, error, response } = await api.POST('/api/public/stores/{slug}/orders', {
      params: { path: { slug } },
      body: visit ? { ...body, visit: await visitWithAgent(visit) } : body,
    });
    if (!data) return { ok: false, message: messageOf(error, response.status) };
    return { ok: true, ...data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/** "Pay now": the order's payment page, open or new. */
export async function payOrder(
  token: string,
): Promise<{ ok: true; payUrl: string | null; payProblem: string | null } | Failed> {
  try {
    const { data, error, response } = await api.POST('/api/public/orders/{token}/pay', {
      params: { path: { token } },
    });
    if (!data) return { ok: false, message: messageOf(error, response.status) };
    return { ok: true, ...data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/**
 * A delivery taken at the counter: the customer's own area and address (17 Dec). Saved once;
 * after that a change is a call to the store.
 */
export async function sendDeliveryDetails(
  token: string,
  details: { zoneId?: string; area?: string; address: string },
): Promise<{ ok: true; order: TrackedOrder } | Failed> {
  try {
    const { data, error, response } = await api.POST('/api/public/orders/{token}/delivery', {
      params: { path: { token } },
      body: details,
    });
    if (!data) return { ok: false, message: messageOf(error, response.status) };
    return { ok: true, order: data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/** Back from the payment page: has the money arrived? */
export async function checkOrder(
  token: string,
): Promise<{ ok: true; order: TrackedOrder } | Failed> {
  try {
    const { data, error, response } = await api.POST('/api/public/orders/{token}/check', {
      params: { path: { token } },
    });
    if (!data) return { ok: false, message: messageOf(error, response.status) };
    return { ok: true, order: data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/** Where the order stands now. */
export async function refreshOrder(
  token: string,
): Promise<{ ok: true; order: TrackedOrder } | Failed> {
  try {
    const { data, error, response } = await api.GET('/api/public/orders/{token}', {
      params: { path: { token } },
    });
    if (!data) return { ok: false, message: messageOf(error, response.status) };
    return { ok: true, order: data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/** Ordering by chat (a test): one turn, against the menu as it is right now. */
export async function chat(
  slug: string,
  history: ChatMessage[],
  cart: CartLine[],
  orderId: string,
): Promise<ChatResult> {
  try {
    const store = await fetchStore(slug);
    if (!store) return { ok: false, message: 'There is no such store.' };
    return await chatTurn(store, history, cart, orderId);
  } catch {
    return { ok: false, message: OFFLINE };
  }
}
