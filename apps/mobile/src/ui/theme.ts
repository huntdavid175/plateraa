import { formatCedis, type Pesewas } from '@brixx/shared';
import { useSyncExternalStore } from 'react';
import type { StyleSheet } from 'react-native';

/**
 * The main action and the tab in use, in the two schemes. Ink, like CosyPOS's "Place Order"
 * (3 Nov, user decision): near-black on the light look and near-white on the dark, so the
 * menu's category pastels carry the colour and the main action stays the strongest thing on
 * screen. The orange comes later; nothing else in the app names these colours, so it's a swap
 * here. Before, blue (16 Sep) and the orange:
 *   light: brand '#E8701A', brandPressed '#D4641A', brandTint '#FEF0E6', brandInk '#C55A10'
 *   dark:  brand '#E8701A', brandPressed '#D4641A', brandTint '#2E1B0B', brandInk '#F59A4E'
 */
const BRAND = {
  light: {
    brand: '#1A1917',
    brandPressed: '#3A3835',
    brandTint: '#ECEAE7',
    brandInk: '#1A1917',
    onBrand: '#FFFFFF',
  },
  dark: {
    brand: '#F2F2F3',
    brandPressed: '#D2D2D6',
    brandTint: '#333337',
    brandInk: '#F2F2F3',
    onBrand: '#161618',
  },
};

/**
 * The counter's look, from the Figma Make design in apps/mobile/assets/design: calm and
 * spacious; white and light grey; one brand colour, only for the main action and the
 * selected tab; status colours only where they mean something, always with a word.
 */
const LIGHT = {
  canvas: '#FFFFFF',
  ground: '#F6F5F3',
  tile: '#ECEAE7',
  tilePressed: '#E4E2DE',
  /** A tile set back: a sold-out item, an order not picked. */
  tileMuted: '#EDECEA',
  /** What sits on the track: the chosen segment, the chosen order. */
  raised: '#FFFFFF',
  field: '#FAFAF9',
  track: '#F0EEEA',
  line: '#E4E2DE',
  divider: '#F0EEEA',
  countBg: '#DEDAD6',
  ink: '#1A1917',
  text2: '#4A4845',
  /** Secondary text; passes 4.5:1 on white. */
  muted: '#6B6860',
  /** Placeholders and decoration only: too faint for text people must read. */
  faint: '#8A8680',
  disabled: '#C5C3BF',
  /** Dark on light and light on dark, for a toast over the counter. */
  inverse: '#1A1917',
  onInverse: '#FFFFFF',
  /** A dot that shows up on `inverse`: a new order's note. */
  onInverseAccent: '#B8A6F8',
  ...BRAND.light,
  online: '#22C55E',
  good: '#16A34A',
  goodBg: '#DCFCE7',
  goodInk: '#166534',
  amber: '#F59E0B',
  amberBg: '#FEF3C7',
  amberInk: '#92400E',
  red: '#EF4444',
  redBg: '#FEF2F2',
  redTint: '#FEE2E2',
  redLine: '#FECACA',
  redInk: '#B91C1C',
  /** A red background under white words, in both schemes. */
  redSolid: '#B91C1C',
  /** The white words on `redSolid`. */
  onSolid: '#FFFFFF',
  offlineBg: '#E8EEF4',
  offlineInk: '#3D5A73',
  /** Violet, so an 'info' badge reads as a note, not as the main action. */
  infoBg: '#F4F1FE',
  infoInk: '#5B21B6',
  stockBg: '#F5E6D3',
  stockInk: '#7A5A36',
  /** The top bar's solid pill and tile: an order being cooked, and one ready. Same in both schemes. */
  cookingBg: '#8CDD8C',
  cookingInk: '#10261A',
  readyBg: '#DAD8FB',
  readyInk: '#1A1917',
  /**
   * The card for a new order from outside (`IncomingOrder`): dark in both schemes, so it stands
   * apart from the counter it floats over.
   */
  popup: '#1C1C1E',
  popupRaised: '#2C2C2F',
  popupLine: '#3A3A3E',
  onPopup: '#F2F2F3',
  /** Secondary words on `popup`; passes 4.5:1. */
  onPopupMuted: '#A0A0A6',
  /** Accept: white words on green, in both schemes. */
  accept: '#15803D',
  acceptPressed: '#166534',
  /** Where an order from outside came from, on a tile with its letter. Same in both schemes. */
  boltBg: '#34D186',
  boltInk: '#07301B',
  chowdeckBg: '#F5A524',
  chowdeckInk: '#3A2203',
};

export type Palette = typeof LIGHT;

/**
 * The same roles on neutral charcoal, as on CosyPOS (3 Nov): no tint of its own, so the
 * category pastels and the status colours stand out on it; status tints keep their own hue.
 */
const DARK: Palette = {
  canvas: '#1C1C1E',
  ground: '#121213',
  tile: '#2A2A2D',
  tilePressed: '#343438',
  tileMuted: '#232326',
  raised: '#3A3A3E',
  field: '#161618',
  track: '#2A2A2D',
  line: '#3A3A3E',
  divider: '#2A2A2D',
  countBg: '#3A3A3E',
  ink: '#F2F2F3',
  text2: '#D2D2D6',
  muted: '#A0A0A6',
  faint: '#77777D',
  disabled: '#4A4A4F',
  inverse: '#F2F2F3',
  onInverse: '#1C1C1E',
  onInverseAccent: '#6D4ED8',
  ...BRAND.dark,
  online: '#22C55E',
  good: '#34D07A',
  goodBg: '#0F2A1C',
  goodInk: '#4ADE80',
  amber: '#F5A623',
  amberBg: '#2A1B07',
  amberInk: '#F5A623',
  red: '#F87171',
  redBg: '#2A0F0F',
  redTint: '#3A1616',
  redLine: '#5C2323',
  redInk: '#F87171',
  redSolid: '#B91C1C',
  onSolid: '#FFFFFF',
  offlineBg: '#1A2530',
  offlineInk: '#A7C0D6',
  infoBg: '#1C1630',
  infoInk: '#C4B5FD',
  stockBg: '#2E2317',
  stockInk: '#D9B68A',
  cookingBg: '#8CDD8C',
  cookingInk: '#10261A',
  readyBg: '#DAD8FB',
  readyInk: '#1A1917',
  popup: '#2C2C2F',
  popupRaised: '#38383C',
  popupLine: '#48484D',
  onPopup: '#F2F2F3',
  onPopupMuted: '#B0B0B6',
  accept: '#15803D',
  acceptPressed: '#166534',
  boltBg: '#34D186',
  boltInk: '#07301B',
  chowdeckBg: '#F5A524',
  chowdeckInk: '#3A2203',
};

export type Scheme = 'light' | 'dark';

const PALETTES: Record<Scheme, Palette> = { light: LIGHT, dark: DARK };
let current: Scheme = 'light';
const listeners = new Set<() => void>();

/**
 * The colours of the scheme in use. Read them while rendering, or inside `themed` and
 * `themedStyles`; a plain module-level constant would keep the scheme the app started with.
 */
export const colors: Palette = new Proxy({} as Palette, {
  get: (_, key) => PALETTES[current][key as keyof Palette],
});

/**
 * Something built from `colors` once for each scheme, such as a table of tones. Reading from it
 * gives the version for the scheme in use.
 */
export function themed<T extends object>(make: () => T): T {
  const made = {} as Record<Scheme, T>;
  const was = current;
  try {
    for (const scheme of ['light', 'dark'] as const) {
      current = scheme;
      made[scheme] = make();
    }
  } finally {
    current = was;
  }
  return new Proxy({} as T, { get: (_, key) => made[current][key as keyof T] });
}

/** A screen's styles, made once for each scheme: `styles.row` is the row for the scheme in use. */
export const themedStyles = <T extends StyleSheet.NamedStyles<T>>(make: () => T): T => themed(make);

export const getScheme = () => current;

/**
 * Switches every colour to `scheme`. Screens already drawn keep their colours until they draw
 * again, so the app's screens are drawn afresh when it changes (app/_layout.tsx).
 */
export function setScheme(scheme: Scheme) {
  if (scheme === current) return;
  current = scheme;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useScheme = (): Scheme => useSyncExternalStore(subscribe, getScheme);

/** DM Sans for words, DM Mono for money and order numbers (loaded in app/_layout.tsx). */
export const font = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
};

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

/**
 * Firm corners, like a till rather than a phone app (3 Nov, user request: soft rounding on
 * everything read as generated). `lg` for tiles, big buttons and rows; `md` for keys, fields
 * and small buttons; `sm` for what sits inside them; `xl` for sheets and dialogs. Pills only
 * for small tokens (chips, status badges), circles only for round things (avatars, dots,
 * counts). A box inside another takes a smaller radius than the one around it.
 */
export const radii = { sm: 4, md: 6, lg: 8, xl: 12, pill: 999 };

/** Three sizes do most of the work: small labels, medium names, large totals. */
export const text = {
  label: 12,
  small: 14,
  body: 16,
  heading: 20,
  total: 24,
  title: 26,
  key: 26,
  huge: 40,
};

/** Money as the counter shows it: "GH₵ 35.00". */
export const cedis = (amount: number) => formatCedis(amount as Pesewas).replace('GH₵', 'GH₵ ');

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
