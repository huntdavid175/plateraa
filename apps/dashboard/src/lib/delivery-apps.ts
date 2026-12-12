import { DELIVERY_PLATFORMS, type DeliveryPlatform } from '@brixx/shared';
import { api, call } from './api';
import { queryClient } from './query';
import { shiftDays } from './expenses';
import { todayHere } from './money';

export const fetchDeliveryApps = () => call(api.GET('/api/delivery-apps'));
export type DeliveryApp = Awaited<ReturnType<typeof fetchDeliveryApps>>['apps'][number];
export type Commission = DeliveryApp['commission'];

export const fetchAppPrices = (platform: DeliveryPlatform) =>
  call(api.GET('/api/delivery-apps/{platform}/prices', { params: { path: { platform } } }));
export type AppPriceLine = Awaited<ReturnType<typeof fetchAppPrices>>['lines'][number];

export const requestLink = ({ platform, storeRef }: { platform: string; storeRef: string }) =>
  call(
    api.PUT('/api/delivery-apps/{platform}/link', {
      params: { path: { platform } },
      body: { storeRef },
    }),
  );

export const removeLink = (platform: string) =>
  call(api.DELETE('/api/delivery-apps/{platform}/link', { params: { path: { platform } } }));

export const saveCommission = ({ platform, ...body }: Commission & { platform: string }) =>
  call(
    api.PUT('/api/delivery-apps/{platform}/commission', { params: { path: { platform } }, body }),
  );

export const saveAppPrices = ({
  platform,
  prices,
}: {
  platform: string;
  prices: { itemId: string; variantId: string | null; price: number | null }[];
}) =>
  call(
    api.PUT('/api/delivery-apps/{platform}/prices', {
      params: { path: { platform } },
      body: { prices },
    }),
  );

/** Reloads the apps, and the menu, which carries the same prices. */
export const refreshDeliveryApps = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['delivery-apps'] }),
    queryClient.invalidateQueries({ queryKey: ['delivery-app-prices'] }),
    queryClient.invalidateQueries({ queryKey: ['menu'] }),
  ]);

/** Each app's name, its address on the dashboard and its own logo (`public/platforms`). */
export const APP_INFO: Record<DeliveryPlatform, { name: string; slug: string; logo: string }> = {
  BOLT_FOOD: { name: 'Bolt Food', slug: 'bolt-food', logo: '/platforms/bolt-food.png' },
  CHOWDECK: { name: 'Chowdeck', slug: 'chowdeck', logo: '/platforms/chowdeck.png' },
  MENUFINDER: { name: 'Menufinder', slug: 'menufinder', logo: '/platforms/menufinder.png' },
  RYNO: { name: 'Ryno', slug: 'ryno', logo: '/platforms/ryno.png' },
};

export const platformOfSlug = (slug: string): DeliveryPlatform | null =>
  DELIVERY_PLATFORMS.find((platform) => APP_INFO[platform].slug === slug) ?? null;

/**
 * A menu price raised by a percent, rounded up to the next 50 pesewas, so the app's prices stay
 * round. Whole-number maths only.
 */
export const raisedBy = (menuPrice: number, percent: number) =>
  Math.ceil((menuPrice * (100 + percent)) / 5000) * 50;

/** How much higher than the menu, as "+15%", or "−5%" when it's lower. */
export function differenceWords(menuPrice: number, appPrice: number): string {
  if (menuPrice === 0 || appPrice === menuPrice) return 'Same';
  const percent = Math.round(((appPrice - menuPrice) * 100) / menuPrice);
  if (percent === 0) return appPrice > menuPrice ? '+<1%' : '−<1%';
  return percent > 0 ? `+${percent}%` : `−${-percent}%`;
}

/** Basis points as the percent someone would type: 1250 → "12.5". */
export function percentText(bps: number): string {
  const whole = String(Math.trunc(bps / 100));
  const fraction = String(bps % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

/** A connected app quiet this many days gets a warning: its link may be broken, or the store paused. */
const QUIET_DAYS = 3;

/**
 * How many days a connected app has sent nothing (since its last order, or since it was
 * connected), once that's `QUIET_DAYS` or more; otherwise null.
 */
export function quietDays(app: DeliveryApp, now = Date.now()): number | null {
  const since = app.lastOrderAt ?? app.connectedAt;
  if (app.status !== 'CONNECTED' || !since) return null;
  const days = Math.floor((now - new Date(since).getTime()) / 86_400_000);
  return days >= QUIET_DAYS ? days : null;
}

/** The Orders page filtered to one app over the last 7 days. */
export function ordersLink(platform: DeliveryPlatform): string {
  const today = todayHere();
  return `/orders?source=${platform}&from=${shiftDays(today, -6)}&to=${today}`;
}
