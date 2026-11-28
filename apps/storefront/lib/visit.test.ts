import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VISIT_GAP_MS, currentVisit } from './visit';

const now = Date.parse('2026-11-28T12:00:00Z');
const page = (search = '', referrer = '', framed = false) => ({
  search,
  referrer,
  host: 'brixxstorefront.vercel.app',
  framed,
});

describe('currentVisit', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => kept.set(key, value),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts a visit, with the tag and the site that sent it', () => {
    const first = currentVisit('kofis', page('?from=instagram', 'https://l.instagram.com/'), now);
    expect(first).toMatchObject({
      fresh: true,
      visit: { from: 'instagram', referrer: 'https://l.instagram.com/' },
    });
  });

  it('goes on while the customer keeps coming back, and starts again after 30 minutes away', () => {
    const first = currentVisit('kofis', page('?from=whatsapp'), now)!;
    const again = currentVisit('kofis', page(), now + VISIT_GAP_MS - 1)!;
    expect(again).toEqual({ visit: first.visit, fresh: false });
    const later = currentVisit('kofis', page(), now + 2 * VISIT_GAP_MS)!;
    expect(later.fresh).toBe(true);
    expect(later.visit.id).not.toBe(first.visit.id);
    expect(later.visit.from).toBeUndefined();
  });

  it('starts a new visit through a link with a different tag', () => {
    const first = currentVisit('kofis', page('?from=whatsapp'), now)!;
    const other = currentVisit('kofis', page('?from=tiktok'), now + 60_000)!;
    expect(other.fresh).toBe(true);
    expect(other.visit.id).not.toBe(first.visit.id);
  });

  it('keeps each store’s visits apart', () => {
    currentVisit('kofis', page(), now);
    expect(currentVisit('amas', page(), now)?.fresh).toBe(true);
  });

  it('ignores the store itself as the page that sent them', () => {
    const visit = currentVisit(
      'kofis',
      page('', 'https://brixxstorefront.vercel.app/kofis/o/x'),
      now,
    );
    expect(visit?.visit.referrer).toBeUndefined();
  });

  it('counts nothing for the dashboard’s preview', () => {
    expect(currentVisit('kofis', page('', '', true), now)).toBeNull();
    expect(currentVisit('kofis', page('?preview'), now)).toBeNull();
  });
});
