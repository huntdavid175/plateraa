import { ulid } from 'ulid';

/**
 * This browser's visit to a store (28 Nov: where customers come from). A visit is counted once,
 * when the store is opened, and its id goes with any order placed in it, so the dashboard can put
 * the sale down to where the visit came from. The API works out the source from what's here.
 *
 * A new visit starts when the store is opened after 30 minutes away, or through a link with a
 * different tag. Nothing is counted for the dashboard's preview of the page (it's in a frame, or
 * opened with `?preview`), so the owner checking their own store doesn't swell the figures.
 */
export interface Visit {
  id: string;
  /** The tag on the link (`?from=instagram`). */
  from?: string;
  /** The page that sent them, if it was another site. */
  referrer?: string;
}

interface Kept extends Visit {
  /** When the store was last opened in this visit, in ms. */
  at: number;
}

/** Away this long, and opening the store again is a new visit. */
export const VISIT_GAP_MS = 30 * 60_000;

const keyOf = (slug: string) => `brixx-visit-${slug}`;

/**
 * The visit going on now, and whether it has just begun (so it's counted). Null when visits
 * aren't counted here: the dashboard's preview, or a browser that keeps nothing.
 */
export function currentVisit(
  slug: string,
  page: { search: string; referrer: string; host: string; framed: boolean },
  now = Date.now(),
): { visit: Visit; fresh: boolean } | null {
  const params = new URLSearchParams(page.search);
  if (page.framed || params.has('preview')) return null;
  const from = params.get('from')?.trim().slice(0, 40) || undefined;
  // Moving about the store itself (its order status page, say) isn't where anyone came from.
  const referrer = page.referrer && !sameHost(page.referrer, page.host) ? page.referrer : undefined;

  try {
    const kept = parse(window.localStorage.getItem(keyOf(slug)));
    const goesOn = kept && now - kept.at < VISIT_GAP_MS && (!from || from === kept.from);
    const visit: Visit = goesOn
      ? {
          id: kept.id,
          ...(kept.from ? { from: kept.from } : {}),
          ...(kept.referrer ? { referrer: kept.referrer } : {}),
        }
      : {
          id: ulid(),
          ...(from ? { from } : {}),
          ...(referrer ? { referrer: referrer.slice(0, 500) } : {}),
        };
    window.localStorage.setItem(keyOf(slug), JSON.stringify({ ...visit, at: now } satisfies Kept));
    return { visit, fresh: !goesOn };
  } catch {
    return null;
  }
}

/** Keeps the visit going while the customer is still here (placing an order, say). */
export function touchVisit(slug: string, visit: Visit, now = Date.now()) {
  try {
    window.localStorage.setItem(keyOf(slug), JSON.stringify({ ...visit, at: now } satisfies Kept));
  } catch {
    // Nothing kept; the order still carries the visit.
  }
}

function sameHost(referrer: string, host: string): boolean {
  try {
    return new URL(referrer).host === host;
  } catch {
    return false;
  }
}

function parse(raw: string | null): Kept | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Kept>;
    return typeof value.id === 'string' && typeof value.at === 'number' ? (value as Kept) : null;
  } catch {
    return null;
  }
}
