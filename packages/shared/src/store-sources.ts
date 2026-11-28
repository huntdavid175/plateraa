/**
 * Where visitors to an online store come from (28 Nov, user request). The API works a visit's
 * source out with `storeSourceOf`; the dashboard shows the names and hands out a tagged link for
 * each place a vendor posts (`?from=instagram`), because WhatsApp and Instagram often open links
 * without saying where they came from. A source key never changes once visits use it.
 */
export const STORE_SOURCES = [
  'instagram',
  'whatsapp',
  'tiktok',
  'facebook',
  'snapchat',
  'x',
  'google',
  'qr',
  'other',
  'direct',
] as const;
export type StoreSource = (typeof STORE_SOURCES)[number];

export const STORE_SOURCE_NAMES: Record<StoreSource, string> = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  snapchat: 'Snapchat',
  x: 'X',
  google: 'Google',
  qr: 'QR code',
  other: 'Other sites',
  direct: 'Direct',
};

/** The places a vendor posts their link, each with its own tagged link on the dashboard. */
export const SHARE_SOURCES = [
  'instagram',
  'whatsapp',
  'tiktok',
  'facebook',
  'snapchat',
  'x',
] as const satisfies readonly StoreSource[];

/** The store's link tagged for one place: `https://…/kofis-kitchen?from=instagram`. */
export function taggedStoreLink(url: string, source: StoreSource): string {
  return `${url}${url.includes('?') ? '&' : '?'}from=${source}`;
}

/** Sites, by the end of their address. */
const SITES: readonly [RegExp, StoreSource][] = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(whatsapp\.com|whatsapp\.net|wa\.me)$/, 'whatsapp'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'facebook'],
  [/(^|\.)snapchat\.com$/, 'snapchat'],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, 'x'],
  // google.com, google.com.gh, google.co.uk, google.de, news.google.com …
  [/(^|\.)google\.(com|com\.[a-z]{2}|co\.[a-z]{2}|[a-z]{2})$/, 'google'],
];

/** Android apps, when a link opened from one names it as the sender ("android-app://…"). */
const APPS: Record<string, StoreSource> = {
  'com.instagram.android': 'instagram',
  'com.whatsapp': 'whatsapp',
  'com.whatsapp.w4b': 'whatsapp',
  'com.zhiliaoapp.musically': 'tiktok',
  'com.ss.android.ugc.trill': 'tiktok',
  'com.facebook.katana': 'facebook',
  'com.facebook.orca': 'facebook',
  'com.facebook.lite': 'facebook',
  'com.snapchat.android': 'snapchat',
  'com.twitter.android': 'x',
  'com.google.android.googlequicksearchbox': 'google',
  'com.google.android.gm': 'other',
};

/** The in-app browsers that say who they are in their user agent. */
const IN_APP: readonly [RegExp, StoreSource][] = [
  [/Instagram/i, 'instagram'],
  [/\b(FBAN|FBAV|FB_IAB|FBIOS|FB4A)\b/, 'facebook'],
  [/musical_ly|BytedanceWebview|TikTok|\btrill\b/i, 'tiktok'],
  [/Snapchat/i, 'snapchat'],
  [/WhatsApp/i, 'whatsapp'],
];

/** "l.instagram.com" from "https://l.instagram.com/?u=…", lower case; null if it isn't a web address. */
export function referrerHost(referrer: string | null | undefined): string | null {
  const match = /^https?:\/\/([^/?#:]+)/i.exec(referrer?.trim() ?? '');
  return match?.[1] ? match[1].toLowerCase().replace(/^www\./, '') : null;
}

/**
 * Where one visit came from, most certain first: the tag on the link the vendor shared, then the
 * site or app that sent it, then the app it's open in, and Direct when nothing says (a typed
 * address, a bookmark, or an app that keeps quiet). A tag that isn't ours is Other sites.
 */
export function storeSourceOf(visit: {
  from?: string | null | undefined;
  referrer?: string | null | undefined;
  userAgent?: string | null | undefined;
}): StoreSource {
  const tag = visit.from?.trim().toLowerCase();
  if (tag) {
    return (STORE_SOURCES as readonly string[]).includes(tag) && tag !== 'direct'
      ? (tag as StoreSource)
      : 'other';
  }

  const referrer = visit.referrer?.trim() ?? '';
  const app = /^android-app:\/\/([a-z0-9_.]+)/i.exec(referrer)?.[1]?.toLowerCase();
  if (app) return APPS[app] ?? 'other';
  const host = referrerHost(referrer);
  if (host) return SITES.find(([site]) => site.test(host))?.[1] ?? 'other';

  const agent = visit.userAgent ?? '';
  return IN_APP.find(([pattern]) => pattern.test(agent))?.[1] ?? 'direct';
}
