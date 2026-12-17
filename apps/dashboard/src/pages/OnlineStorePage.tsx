import {
  SHARE_SOURCES,
  STORE_DAYS,
  STORE_SOURCE_NAMES,
  STOREFRONT_LOOKS,
  STOREFRONT_THEMES,
  clockAt,
  hoursWords,
  isOpenAt,
  opensWords,
  taggedStoreLink,
  timeWords,
  type StoreDay,
  type StoreHours,
  type StorefrontTheme,
} from '@brixx/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Palette, QrCode } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '@/components/arc/alert/alert';
import { Badge } from '@/components/arc/badge/badge';
import { Button } from '@/components/arc/button/button';
import { CopyButton } from '@/components/arc/copy-button/copy-button';
import { Dialog, DialogContent } from '@/components/arc/dialog/dialog';
import { Drawer, DrawerContent } from '@/components/arc/drawer/drawer';
import { Input } from '@/components/arc/input/input';
import { Switch } from '@/components/arc/switch/switch';
import { TimePicker } from '@/components/arc/time-picker/time-picker';
import { Bento, Cedis, Tile } from '@/components/app/bento';
import { SwitchRow } from '@/components/app/setting-row';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { fetchMenu } from '../lib/menu';
import { clock } from '../lib/money';
import { fetchOrders, paymentState } from '../lib/orders';
import { PHOTO_SIZES, storePhotoPath } from '../lib/photos';
import { saveInPlace } from '../lib/save-in-place';
import { useSession } from '../lib/session';
import {
  fetchStorefront,
  refreshStorefront,
  saveStorefront,
  type SaveStorefront,
  type Storefront,
} from '../lib/storefront';
import { phoneWords } from '../lib/words';
import { useMe } from '../shell/Shell';
import { Page } from '../ui/Page';
import { PhotoPicker } from '../ui/PhotoPicker';
import { SourceMark } from '../ui/SourceMark';

/** The vendors are in Ghana; the store's page keeps its hours in the same zone. */
const TIME_ZONE = 'Africa/Accra';

/**
 * The online store (plan.md §4.0), for the owner and managers, as a bento grid: whether it's
 * open and its link, a live picture of the page customers see, today's online orders, what it
 * depends on (Moolre, delivery zones, hours), how online orders work, and its look. The delivery
 * zones and the Moolre account stay in Settings.
 */
export function OnlineStorePage() {
  const { tenantId } = useSession();
  const store = useQuery({ queryKey: ['storefront', tenantId], queryFn: fetchStorefront });
  return (
    <Page title="Online store" subtitle="Customers order and pay from your own link.">
      {store.isPending && (
        <Bento>
          <Skeleton className="col-span-2 h-56 rounded-(--radius-surface) lg:col-span-3" />
          <Skeleton className="col-span-2 h-96 rounded-(--radius-surface) lg:col-span-1 lg:row-span-2" />
          <Skeleton className="col-span-2 h-36 rounded-(--radius-surface) lg:col-span-3" />
        </Bento>
      )}
      {store.isError && (
        <Alert tone="danger" title="Couldn’t load your online store">
          {store.error.message}
        </Alert>
      )}
      {store.data && <OnlineStore store={store.data} />}
    </Page>
  );
}

function OnlineStore({ store }: { store: Storefront }) {
  const me = useMe();
  const { tenantId } = useSession();
  const isOwner = me.capabilities.includes('settings.manage');
  const menu = useQuery({ queryKey: ['menu', tenantId], queryFn: fetchMenu });
  const saving = useMutation({
    mutationFn: saveStorefront,
    meta: { ok: 'Online store saved' },
    // Switches and the look change at once and stay put; they go back if saving fails. The
    // phone number waits for the reload, which returns it tidied.
    ...saveInPlace(['storefront', tenantId], (current: Storefront, next: SaveStorefront) => ({
      ...current,
      enabled: next.enabled,
      takingOrders: next.takingOrders,
      cashOnPickup: next.cashOnPickup,
      acceptFirst: next.acceptFirst,
      theme: next.theme,
      area: next.area || null,
      hours: next.hours,
    })),
    onSettled: refreshStorefront,
  });
  const saved: SaveStorefront = {
    enabled: store.enabled,
    takingOrders: store.takingOrders,
    cashOnPickup: store.cashOnPickup,
    acceptFirst: store.acceptFirst,
    theme: store.theme,
    area: store.area ?? '',
    phone: store.phone ? phoneWords(store.phone) : '',
    hours: store.hours,
  };
  const set = (patch: Partial<SaveStorefront>) => saving.mutate({ ...saved, ...patch });

  // The preview reloads when the store or the menu has changed on the server: their queries'
  // last update, held while a save is on its way, so it never reloads onto the old page.
  const storeQuery = useQuery({ queryKey: ['storefront', tenantId], queryFn: fetchStorefront });
  const latest = `${storeQuery.dataUpdatedAt}-${menu.dataUpdatedAt}`;
  const version = useRef(latest);
  if (!saving.isPending) version.current = latest;

  return (
    <div className="flex flex-col gap-4">
      {saving.error && (
        <Alert tone="danger" title="Couldn’t save">
          {saving.error.message}
        </Alert>
      )}
      <Bento>
        <StatusTile store={store} onSet={set} />
        <PreviewTile store={store} version={version.current} />

        {store.enabled && (
          <>
            <OnlineOrdersTile />
            <PaymentsTile store={store} isOwner={isOwner} cashOnPickup={saved.cashOnPickup} />
            <DeliveryTile zones={store.deliveryZones} />

            <Tile title="How online orders work" className="col-span-2">
              <ul className="-mx-4 -mb-4 flex flex-col divide-y border-t sm:-mx-5 sm:-mb-5">
                <SwitchRow
                  title="Cash when they collect"
                  detail="Customers picking up may pay you in cash when they come. Their order is cooked before it’s paid."
                  on={saved.cashOnPickup}
                  onChange={(on) => set({ cashOnPickup: on })}
                />
                <SwitchRow
                  title="Accept orders first"
                  detail="Online orders wait on the tablet until someone taps Accept. When it’s off, a paid order goes straight to the kitchen."
                  on={saved.acceptFirst}
                  onChange={(on) => set({ acceptFirst: on })}
                />
              </ul>
            </Tile>
            <HoursTile
              hours={saved.hours}
              busy={saving.isPending}
              onSave={(hours) => saving.mutate({ ...saved, hours })}
            />

            <ShareTile url={store.url} />

            <Tile title="Look" className="col-span-2">
              <ThemePicker theme={saved.theme} onChange={(theme) => set({ theme })} />
            </Tile>
            <Tile title="Photos" className="col-span-2">
              <StorePhotos store={store} />
            </Tile>

            <Tile title="On your store’s page" className="col-span-2 lg:col-span-4">
              <StoreDetails
                saved={saved}
                busy={saving.isPending}
                onSave={(details) => saving.mutate({ ...saved, ...details })}
              />
            </Tile>
          </>
        )}
      </Bento>
    </div>
  );
}

/** Where the store stands right now, in words and a dot. */
function statusOf(
  store: Storefront,
  now: Date,
): {
  words: string;
  detail: string;
  tone: 'success' | 'warning' | 'muted';
} {
  if (!store.enabled) {
    return {
      words: 'Switched off',
      detail: 'Your link doesn’t open a store. Switch it on to share it.',
      tone: 'muted',
    };
  }
  if (!store.takingOrders) {
    return {
      words: 'Not taking orders',
      detail: 'Customers see your menu but can’t order until you switch orders back on.',
      tone: 'warning',
    };
  }
  if (isOpenAt(store.hours, now, TIME_ZONE)) {
    const today = store.hours[clockAt(now, TIME_ZONE).day];
    return {
      words: 'Open now',
      detail: today.open ? `Taking orders until ${timeWords(today.to)}.` : 'Taking orders.',
      tone: 'success',
    };
  }
  return {
    words: 'Closed',
    detail: opensWords(store.hours, now, TIME_ZONE) ?? 'Closed every day: set your hours.',
    tone: 'warning',
  };
}

const DOTS = { success: 'bg-success', warning: 'bg-warning', muted: 'bg-muted-foreground' };

function StatusTile({
  store,
  onSet,
}: {
  store: Storefront;
  onSet: (patch: Partial<SaveStorefront>) => void;
}) {
  const [showQr, setShowQr] = useState(false);
  const status = statusOf(store, new Date());
  return (
    <Tile title="Your store" className="col-span-2 lg:col-span-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-3 font-heading text-3xl leading-none font-medium tracking-[-0.03em]">
            <span className={cn('size-3 shrink-0 rounded-full', DOTS[status.tone])} aria-hidden />
            {status.words}
          </p>
          <p className="text-sm text-text-secondary">{status.detail}</p>
        </div>
        <div className="flex flex-col gap-3">
          <label className="flex items-center justify-end gap-3 text-sm">
            Online store
            <Switch checked={store.enabled} onCheckedChange={(on) => onSet({ enabled: on })} />
          </label>
          {store.enabled && (
            <label className="flex items-center justify-end gap-3 text-sm">
              Taking orders
              <Switch
                checked={store.takingOrders}
                onCheckedChange={(on) => onSet({ takingOrders: on })}
              />
            </label>
          )}
        </div>
      </div>
      {store.enabled && (
        <div className="mt-auto flex flex-wrap items-center gap-3 rounded-(--radius-panel) bg-muted/60 p-3">
          <a
            href={store.url}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 flex-1 truncate text-sm text-accent-strong underline-offset-2 hover:underline"
          >
            {store.url}
          </a>
          <div className="flex gap-2">
            <CopyButton value={store.url} label="Copy link" />
            <Button variant="secondary" onClick={() => setShowQr(true)}>
              <QrCode size={16} strokeWidth={1.75} aria-hidden />
              QR code
            </Button>
          </div>
        </div>
      )}
      <Dialog open={showQr} onOpenChange={setShowQr}>
        {showQr && <QrCodeContent url={store.url} onClose={() => setShowQr(false)} />}
      </Dialog>
    </Tile>
  );
}

/** The width the store's page is laid out at inside the preview: a common phone's. */
const PHONE_WIDTH = 390;

/**
 * The store's real page, as a customer's phone shows it (user report, 19 Nov: a hand-drawn
 * picture of it had drifted and "looks nothing like the actual page"). The page itself is shown,
 * laid out at a phone's width and shrunk to fit the frame, so it can't drift again. It reloads
 * once each change here or on the menu has saved (`version`); the store page reads fresh data on
 * every visit. It's a still picture of the top of the page: no scrolling or tapping.
 */
function PreviewTile({ store, version }: { store: Storefront; version: string }) {
  return (
    <Tile title="What customers see" className="col-span-2 lg:col-span-1 lg:row-span-3">
      <div className="mx-auto aspect-[390/760] w-full max-w-[15rem] overflow-hidden rounded-[1.75rem] border-[6px] border-foreground/90 bg-background shadow-sm">
        <LivePage key={version} url={store.url} />
      </div>
      {!store.enabled && (
        <p className="text-center text-xs text-muted-foreground">
          The store is switched off, so this is what customers see at its link.
        </p>
      )}
      <a
        href={store.url}
        target="_blank"
        rel="noreferrer"
        className="self-center text-sm font-medium text-accent-strong underline-offset-2 hover:underline"
      >
        Open the real page
      </a>
    </Tile>
  );
}

/** The store's page in a frame as wide as a phone, scaled to the box it's in. */
function LivePage({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const node = box.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = size ? size.width / PHONE_WIDTH : 0;
  return (
    <div ref={box} className="relative size-full">
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      {size && (
        <iframe
          src={url}
          title="Your store’s page, as customers see it"
          onLoad={() => setLoaded(true)}
          // A still picture of the top of the page (user request, 19 Nov): it doesn't scroll and
          // can't be tapped or tabbed into; "Open the real page" is there to use it.
          scrolling="no"
          tabIndex={-1}
          className={cn(
            'pointer-events-none absolute top-0 left-0 origin-top-left border-0 transition-opacity',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
          style={{
            width: PHONE_WIDTH,
            height: size.height / scale,
            transform: `scale(${scale})`,
          }}
        />
      )}
    </div>
  );
}

/** Today's orders from the store: how many, what they came to, and the latest few. */
function OnlineOrdersTile() {
  const { tenantId } = useSession();
  const query = { source: 'STOREFRONT' as const, limit: 100 };
  const orders = useQuery({
    queryKey: ['orders', tenantId, query],
    queryFn: () => fetchOrders(query),
  });
  const rows = orders.data ?? [];
  const counted = rows.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED');
  const total = counted.reduce((sum, order) => sum + order.amountDue, 0);
  return (
    <Tile
      title="Online orders today"
      to="/orders?source=STOREFRONT"
      toLabel="Open today’s online orders"
    >
      {orders.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <>
          <span className="font-heading text-2xl leading-none tracking-[-0.03em] tabular-nums">
            {counted.length}
          </span>
          {counted.length > 0 && <Cedis amount={total} className="[--text-3xl:var(--text-lg)]" />}
          <ul className="mt-auto flex flex-col gap-1.5">
            {rows.slice(0, 3).map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">
                  <span className="font-mono">{order.displayNumber}</span>{' '}
                  <span className="text-muted-foreground">{clock(order.takenAt)}</span>
                </span>
                <span className="text-muted-foreground">{paymentState(order).label}</span>
              </li>
            ))}
            {rows.length === 0 && (
              <li className="text-xs text-muted-foreground">None yet today.</li>
            )}
          </ul>
        </>
      )}
    </Tile>
  );
}

function PaymentsTile({
  store,
  isOwner,
  cashOnPickup,
}: {
  store: Storefront;
  isOwner: boolean;
  cashOnPickup: boolean;
}) {
  const who = isOwner ? 'you connect your' : 'the owner connects the';
  return (
    <Tile
      title="Payments"
      {...(isOwner ? { to: '/settings?tab=payments', toLabel: 'Open payments in Settings' } : {})}
      tone={store.moolreConnected ? undefined : 'warning'}
    >
      {store.moolreConnected ? (
        <>
          <Badge tone="success" icon={<Check size={12} aria-hidden />}>
            Payment connected
          </Badge>
          <p className="text-xs text-muted-foreground">
            Paying online goes straight into your own payment account.
          </p>
        </>
      ) : (
        <>
          <Badge tone="warning">Payment not connected</Badge>
          <p className="text-xs text-muted-foreground">
            {cashOnPickup
              ? `Until ${who} payment account, customers can only pay cash when they collect.`
              : `Until ${who} payment account, nobody can pay, so the store can’t take orders.`}
          </p>
        </>
      )}
    </Tile>
  );
}

function DeliveryTile({ zones }: { zones: number }) {
  return (
    <Tile
      title="Delivery"
      to="/settings?tab=delivery"
      toLabel="Open delivery zones in Settings"
      className="col-span-2 lg:col-span-1"
    >
      <span className="font-heading text-2xl leading-none tracking-[-0.03em] tabular-nums">
        {zones}
      </span>
      <p className="text-xs text-muted-foreground">
        {zones === 0
          ? 'No delivery zones yet, so customers can only pick up. Add zones in Settings.'
          : zones === 1
            ? 'Zone customers can pick, with its fee.'
            : 'Zones customers can pick, each with its fee.'}
      </p>
    </Tile>
  );
}

/** How each day reads in the list of hours. */
const DAY_LABELS: Record<StoreDay, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

/**
 * The week the store keeps (16 Sep, user request): the week in words here, edited in a drawer.
 * Outside these times the store's page shows as closed and nobody can order; "Taking orders"
 * closes it by hand whatever the hours say.
 */
function HoursTile({
  hours,
  busy,
  onSave,
}: {
  hours: StoreHours;
  busy: boolean;
  onSave: (hours: StoreHours) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Tile title="Opening hours" className="col-span-2 lg:col-span-1">
      <p className="text-sm">{hoursWords(hours)}</p>
      <Button variant="secondary" className="mt-auto self-start" onClick={() => setOpen(true)}>
        Change hours
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        {open && (
          <HoursEditor
            saved={hours}
            busy={busy}
            onSave={(next) => {
              onSave(next);
              setOpen(false);
            }}
          />
        )}
      </Drawer>
    </Tile>
  );
}

function HoursEditor({
  saved,
  busy,
  onSave,
}: {
  saved: StoreHours;
  busy: boolean;
  onSave: (hours: StoreHours) => void;
}) {
  const [hours, setHours] = useState(saved);
  const set = (day: StoreDay, patch: Partial<StoreHours[StoreDay]>) =>
    setHours((current) => ({ ...current, [day]: { ...current[day], ...patch } }));
  const everyDay = () =>
    setHours((current) => {
      const first = STORE_DAYS.find((day) => current[day].open);
      if (!first) return current;
      const { from, to } = current[first];
      return Object.fromEntries(
        STORE_DAYS.map((day) => [day, { ...current[day], from, to }]),
      ) as StoreHours;
    });
  const changed = JSON.stringify(hours) !== JSON.stringify(saved);

  return (
    <DrawerContent
      title="Opening hours"
      description="Your store closes itself outside these times, and customers see when it opens again. A closing time earlier than the opening one means you close after midnight."
    >
      <div className="flex flex-col gap-5">
        <ul className="flex flex-col divide-y">
          {STORE_DAYS.map((day) => (
            <li key={day} className="flex flex-col gap-3 py-3">
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">{DAY_LABELS[day]}</span>
                <span className="flex items-center gap-3 text-sm text-muted-foreground">
                  {hours[day].open ? 'Open' : 'Closed'}
                  <Switch
                    checked={hours[day].open}
                    onCheckedChange={(open) => set(day, { open })}
                    aria-label={`Open on ${DAY_LABELS[day]}`}
                  />
                </span>
              </label>
              {hours[day].open && (
                <div className="grid grid-cols-2 gap-3">
                  <TimePicker
                    label="Opens"
                    value={hours[day].from}
                    onChange={(from) => set(day, { from })}
                    minuteStep={15}
                  />
                  <TimePicker
                    label="Closes"
                    value={hours[day].to}
                    onChange={(to) => set(day, { to })}
                    minuteStep={15}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          Customers see: <span className="text-foreground">{hoursWords(hours)}</span>
        </p>
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="ghost" onClick={everyDay}>
            Same times every day
          </Button>
          <Button disabled={!changed} loading={busy} onClick={() => onSave(hours)}>
            Save hours
          </Button>
        </div>
      </div>
    </DrawerContent>
  );
}

/** Looks shown on the page before "See all": the one in use first, then the next in order. */
const LOOKS_SHOWN = 5;

/**
 * The store's look: a few to pick from on the page, and all of them in a window (user request,
 * 19 Nov: eighteen at once was too many). The one in use always shows first, so a look picked
 * from the window joins the short list.
 */
function ThemePicker({
  theme,
  onChange,
}: {
  theme: StorefrontTheme;
  onChange: (theme: StorefrontTheme) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const shown = [theme, ...STOREFRONT_THEMES.filter((key) => key !== theme)].slice(0, LOOKS_SHOWN);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Now: {STOREFRONT_LOOKS[theme].describe}. The preview shows it as soon as it’s saved.
      </p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Store look">
        {shown.map((key) => (
          <LookSwatch key={key} look={key} chosen={theme === key} onPick={() => onChange(key)} />
        ))}
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="flex flex-col items-center justify-center gap-1.5 rounded-(--radius-control) border border-dashed text-xs text-text-secondary transition-colors hover:border-foreground hover:text-foreground"
        >
          <Palette size={16} strokeWidth={1.75} aria-hidden />
          See all {STOREFRONT_THEMES.length} looks
        </button>
      </div>

      <Dialog open={showAll} onOpenChange={setShowAll}>
        <DialogContent
          title="All looks"
          description="Each look colours the band across the top of your store and its buttons. In daylight the page stays white."
        >
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Store look">
            {STOREFRONT_THEMES.map((key) => (
              <LookSwatch
                key={key}
                look={key}
                chosen={theme === key}
                onPick={() => {
                  onChange(key);
                  setShowAll(false);
                }}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** One look as a tiny store page: its page colour, band, a card and a button. */
function LookSwatch({
  look: key,
  chosen,
  onPick,
}: {
  look: StorefrontTheme;
  chosen: boolean;
  onPick: () => void;
}) {
  const look = STOREFRONT_LOOKS[key];
  const colours = look.light;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      aria-label={`${look.name}: ${look.describe}`}
      title={look.describe}
      onClick={onPick}
      className={cn(
        'overflow-hidden rounded-(--radius-control) border text-left transition-colors',
        chosen
          ? 'border-primary outline-2 outline-offset-1 outline-primary outline-solid'
          : 'hover:border-foreground',
      )}
    >
      <span className="block p-2" style={{ backgroundColor: colours.page }}>
        <span className="block h-3 rounded" style={{ backgroundColor: colours.hero }} />
        <span className="mt-1.5 flex items-center gap-1.5">
          <span className="block h-4 flex-1 rounded" style={{ backgroundColor: colours.card }} />
          <span className="block h-4 w-7 rounded" style={{ backgroundColor: colours.brand }} />
        </span>
      </span>
      <span className="flex items-center justify-between gap-1 bg-surface px-2 py-1.5 text-xs">
        <span className="truncate">{look.name}</span>
        {chosen && (
          <Check size={12} strokeWidth={2} className="shrink-0 text-accent-strong" aria-hidden />
        )}
      </span>
    </button>
  );
}

/** The cover picture across the top of the store's page, and the logo beside its name. */
function StorePhotos({ store }: { store: Storefront }) {
  if (!store.photosReady) {
    return <p className="text-sm text-muted-foreground">Photos can’t be added just yet.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <PhotoPicker
        path={storePhotoPath('cover')}
        url={store.coverUrl}
        longest={PHOTO_SIZES.cover}
        shape="wide"
        label="Cover picture"
        hint="Across the top of your store’s page. A wide photo works best."
        onSaved={refreshStorefront}
      />
      <PhotoPicker
        path={storePhotoPath('logo')}
        url={store.logoUrl}
        longest={PHOTO_SIZES.logo}
        label="Logo"
        hint="Beside your business name. Without one, your initials show."
        onSaved={refreshStorefront}
      />
    </div>
  );
}

/** What the store's page says about the business. Blank means it isn't shown. */
function StoreDetails({
  saved,
  busy,
  onSave,
}: {
  saved: SaveStorefront;
  busy: boolean;
  onSave: (details: Pick<SaveStorefront, 'area' | 'phone'>) => void;
}) {
  const [area, setArea] = useState(saved.area);
  const [phone, setPhone] = useState(saved.phone);
  const changed = area !== saved.area || phone !== saved.phone;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Leave one blank to keep it off the page.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Area"
          maxLength={80}
          placeholder="For example: Osu, Accra"
          value={area}
          onChange={(event) => setArea(event.target.value)}
        />
        <Input
          label="Phone for customers"
          description="A Ghana number, like 024 123 4567."
          inputMode="tel"
          maxLength={20}
          placeholder="024 000 0000"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      </div>
      {changed && (
        <Button
          className="self-start"
          loading={busy}
          onClick={() => onSave({ area: area.trim(), phone: phone.trim() })}
        >
          Save
        </Button>
      )}
    </div>
  );
}

/** Where each link goes, in the vendor's words; the link itself is what Copy gives. */
const SHARE_HINTS: Record<(typeof SHARE_SOURCES)[number], string> = {
  instagram: 'For your bio, posts and stories',
  whatsapp: 'For chats, groups and your status',
  tiktok: 'For your bio and videos',
  facebook: 'For your page and posts',
  snapchat: 'For your stories',
  x: 'For your posts',
};

/**
 * A link for each place the store is shared (28 Nov, user request): the same store, tagged with
 * where it was posted, so Reports can say which places bring visitors and sales. WhatsApp and
 * Instagram often open a plain link without saying where it came from. Each place shows its own
 * app icon (17 Dec, user request), in rows split by hairlines that run to the tile's edges.
 */
function ShareTile({ url }: { url: string }) {
  return (
    <Tile title="Share your store" className="col-span-2 lg:col-span-4">
      <p className="max-w-prose text-sm text-text-secondary">
        Each place gets its own link to your store, so Reports can show where your customers and
        sales come from. Copy the one for the place you’re posting. Your QR code has its own too.
      </p>
      <ul className="-mx-4 -mb-4 grid gap-px overflow-hidden rounded-b-[calc(var(--radius-surface)-1px)] border-t bg-border sm:-mx-5 sm:-mb-5 sm:grid-cols-2 lg:grid-cols-3">
        {SHARE_SOURCES.map((source) => (
          <li key={source} className="flex items-center gap-3 bg-card px-4 py-3 sm:px-5">
            <SourceMark source={source} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">{STORE_SOURCE_NAMES[source]}</span>
              <span className="truncate text-xs text-muted-foreground">{SHARE_HINTS[source]}</span>
            </span>
            <CopyButton value={taggedStoreLink(url, source)} label="Copy" />
          </li>
        ))}
      </ul>
    </Tile>
  );
}

/** The store's link as a QR code: to print for the counter, or put on a post. */
function QrCodeContent({ url: plain, onClose }: { url: string; onClose: () => void }) {
  // Tagged, so visits from the printed code show as such on Reports.
  const url = taggedStoreLink(plain, 'qr');
  const qr = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(url);
    code.make();
    return code;
  }, [url]);
  const download = () => {
    const link = document.createElement('a');
    link.href = qr.createDataURL(10, 4);
    link.download = 'store-qr-code.gif';
    link.click();
  };
  return (
    <DialogContent
      title="Your store’s QR code"
      description="Print it for the counter, or put it on your posts. Scanning it opens your store."
    >
      <div className="flex flex-col gap-4">
        <div
          className="mx-auto w-56 rounded-(--radius-panel) bg-white p-3"
          // The library's own SVG, made from the store's link.
          dangerouslySetInnerHTML={{ __html: qr.createSvgTag({ margin: 0, scalable: true }) }}
        />
        <p className="text-center text-xs break-all text-muted-foreground">{url}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button onClick={download}>Download</Button>
        </div>
      </div>
    </DialogContent>
  );
}
