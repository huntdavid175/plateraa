import { bpsOf, pesewas, type DeliveryPlatform } from '@brixx/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Button } from '@/components/arc/button/button';
import { ConfirmMorph } from '@/components/arc/confirm-morph/confirm-morph';
import { DropdownMenu } from '@/components/arc/dropdown-menu/dropdown-menu';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { Input } from '@/components/arc/input/input';
import { NumberField } from '@/components/arc/number-field/number-field';
import { motionTokens } from '@/components/arc/motion-tokens';
import { Stepper } from '@/components/arc/stepper/stepper';
import { CediInput, MoneyField } from '@/components/app/money-field';
import { Panel } from '@/components/app/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  APP_INFO,
  differenceWords,
  fetchAppPrices,
  fetchDeliveryApps,
  ordersLink,
  percentText,
  platformOfSlug,
  quietDays,
  raisedBy,
  refreshDeliveryApps,
  removeLink,
  requestLink,
  saveAppPrices,
  saveCommission,
  type AppPriceLine,
  type DeliveryApp,
} from '../lib/delivery-apps';
import { ago, amountText, cedis, parseAmount, shortDate } from '../lib/money';
import { useSession } from '../lib/session';
import { useMe } from '../shell/Shell';
import { AppActivity, AppLogo, AppStatus } from './DeliveryAppsPage';

/** The quick raises, in percent. */
const RAISES = [10, 15, 20, 25];

/**
 * One delivery app (12 Dec, user request), in one column (reworked the same day: the prices were
 * squeezed beside the other panels). An app that isn't connected starts with how to connect it;
 * a connected one starts with its prices. The app's cut, and a connected app's details, sit at
 * the foot. Prices are saved together from the bar that rises once one changes; the rest save on
 * their own.
 */
export function DeliveryAppPage() {
  const { app: slug = '' } = useParams();
  const platform = platformOfSlug(slug);
  const { tenantId } = useSession();
  const apps = useQuery({ queryKey: ['delivery-apps', tenantId], queryFn: fetchDeliveryApps });
  if (!platform) return <Navigate to="/delivery-apps" replace />;
  const app = apps.data?.apps.find((each) => each.platform === platform);
  const { name } = APP_INFO[platform];
  const connected = app?.status === 'CONNECTED';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <Link
        to="/delivery-apps"
        className="inline-flex items-center gap-2 self-start text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
        Delivery apps
      </Link>
      <header className="flex items-center gap-4">
        <AppLogo platform={platform} size="lg" />
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="font-heading text-2xl font-medium tracking-[-0.03em] md:text-3xl">
            {name}
          </h1>
          {app ? <AppStatus app={app} size="md" /> : <Skeleton className="h-6 w-40" />}
        </div>
      </header>

      {apps.isError && (
        <Alert tone="danger" title={`Couldn’t load ${name}`}>
          {apps.error.message}
        </Alert>
      )}
      {app ? (
        <>
          {!connected && <SetUpPanel app={app} />}
          <PricesPanel platform={platform} />
          <div className={cn('grid gap-4', connected ? 'md:grid-cols-2' : 'items-start')}>
            <CutPanel key={JSON.stringify(app.commission)} app={app} wide={!connected} />
            {connected && <ConnectedPanel app={app} />}
          </div>
        </>
      ) : (
        !apps.isError && <Skeleton className="h-[32rem] rounded-(--radius-surface)" />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------
 * Connection
 * ------------------------------------------------------------------------------------------- */

/** Not connected yet: the way there on the left, what the owner does next on the right. */
function SetUpPanel({ app }: { app: DeliveryApp }) {
  const isOwner = useMe().capabilities.includes('settings.manage');
  const { name } = APP_INFO[app.platform];
  const [changing, setChanging] = useState(false);
  const cancelling = useMutation({
    mutationFn: () => removeLink(app.platform),
    meta: { ok: 'Request cancelled' },
    onSuccess: refreshDeliveryApps,
  });
  const requested = app.status === 'REQUESTED';

  return (
    <Panel
      title={`Connect ${name}`}
      description={`Brixx links your store on ${name} for you, so you never handle its keys.`}
    >
      <div className="grid border-t md:grid-cols-2">
        <div className="px-5 py-5">
          <Stepper
            orientation="vertical"
            label={`Connecting ${name}`}
            current={requested ? 1 : 0}
            steps={[
              {
                id: 'ask',
                label: 'Ask Brixx to connect it',
                description:
                  requested && app.requestedAt
                    ? `Asked ${shortDate(app.requestedAt.slice(0, 10))}`
                    : `With your store’s name or ID on ${name}.`,
              },
              {
                id: 'link',
                label: `Brixx links your store on ${name}`,
                description: 'We may call you to check the store is yours.',
              },
              {
                id: 'orders',
                label: 'Orders arrive on your tablet',
                description: 'The counter accepts or declines each one.',
              },
            ]}
          />
        </div>
        <div className="border-t px-5 py-5 md:border-t-0 md:border-l">
          {!isOwner ? (
            <p className="text-sm text-muted-foreground">
              {requested
                ? `The owner asked for ${name} as “${app.storeRef}”.`
                : `Only the owner can connect ${name}.`}
            </p>
          ) : requested && !changing ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm text-muted-foreground">Your store on {name}</span>
                  <span className="truncate text-sm font-medium">{app.storeRef}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setChanging(true)}>
                  Change
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                You can set your prices below while you wait.
              </p>
              <ConfirmMorph
                label="Cancel request"
                prompt={`Stop connecting ${name}?`}
                confirmLabel="Stop"
                pendingLabel="Cancelling"
                doneLabel="Cancelled"
                onConfirm={() => cancelling.mutateAsync()}
              />
            </div>
          ) : (
            <RequestForm
              app={app}
              onDone={() => setChanging(false)}
              onCancel={changing ? () => setChanging(false) : undefined}
            />
          )}
        </div>
      </div>
    </Panel>
  );
}

function RequestForm({
  app,
  onDone,
  onCancel,
}: {
  app: DeliveryApp;
  onDone: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const { name } = APP_INFO[app.platform];
  const [storeRef, setStoreRef] = useState(app.storeRef ?? '');
  const [problem, setProblem] = useState<string>();
  const asking = useMutation({
    mutationFn: requestLink,
    meta: { ok: `Brixx will connect ${name}` },
    onSuccess: async () => {
      await refreshDeliveryApps();
      onDone();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (storeRef.trim().length < 2) {
      setProblem(`Type your store’s name or ID on ${name}`);
      return;
    }
    setProblem(undefined);
    asking.mutate({ platform: app.platform, storeRef: storeRef.trim() });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Input
        label={`Your store on ${name}`}
        description={`Its name or ID, as it shows in your ${name} vendor app.`}
        value={storeRef}
        onChange={(event) => setStoreRef(event.target.value)}
        error={problem}
        maxLength={120}
        autoComplete="off"
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={asking.isPending} className={cn(!onCancel && 'w-full')}>
          {onCancel ? 'Save store' : 'Ask Brixx to connect'}
        </Button>
      </div>
    </form>
  );
}

/** Connected: the store, since when, its last order, and Disconnect for the owner. */
function ConnectedPanel({ app }: { app: DeliveryApp }) {
  const isOwner = useMe().capabilities.includes('settings.manage');
  const { name } = APP_INFO[app.platform];
  const disconnecting = useMutation({
    mutationFn: () => removeLink(app.platform),
    meta: { ok: `${name} disconnected` },
    onSuccess: refreshDeliveryApps,
  });
  return (
    <Panel title="Connection" description={`Orders from ${name} come straight to your tablet.`}>
      <Facts
        rows={[
          ['Store', app.storeRef ?? '—'],
          ['Connected', app.connectedAt ? shortDate(app.connectedAt.slice(0, 10)) : '—'],
          ['Orders, 7 days', app.week.orders],
          ['Last order', app.lastOrderAt ? ago(app.lastOrderAt) : 'None yet'],
        ]}
      />
      {quietDays(app) !== null && (
        <div className="border-t px-5 py-3">
          <AppActivity app={app} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4">
        <Link
          to={ordersLink(app.platform)}
          className="inline-flex items-center gap-1 text-sm text-accent-strong hover:underline"
        >
          See its orders
          <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
        </Link>
        {isOwner && (
          <ConfirmMorph
            label="Disconnect"
            tone="danger"
            prompt={`Stop ${name}’s orders reaching your tablet?`}
            confirmLabel="Disconnect"
            pendingLabel="Disconnecting"
            doneLabel="Disconnected"
            onConfirm={() => disconnecting.mutateAsync()}
          />
        )}
      </div>
    </Panel>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="flex flex-col divide-y border-t">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 px-5 py-3">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="truncate text-sm">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------------------------------------------------------------------------------------
 * The app's cut
 * ------------------------------------------------------------------------------------------- */

/** An order of GH₵100, to show what the cut comes to. */
const EXAMPLE = pesewas(10_000);

/** `wide`: the panel has the page's width to itself, so the two fields sit side by side. */
function CutPanel({ app, wide }: { app: DeliveryApp; wide: boolean }) {
  const isOwner = useMe().capabilities.includes('settings.manage');
  const { name } = APP_INFO[app.platform];
  const savedBps = app.commission.rateBps ?? 0;
  const savedFlat = app.commission.flatAmount || null;
  // The field works in percent (12.5); the server in basis points (1250).
  const [percent, setPercent] = useState(savedBps / 100);
  const [flat, setFlat] = useState<number | null>(savedFlat);
  const saving = useMutation({
    mutationFn: saveCommission,
    meta: { ok: `${name}’s cut saved` },
    onSuccess: refreshDeliveryApps,
  });

  const rateBps = Math.round(percent * 100);
  const flatAmount = flat || null;
  const changed = rateBps !== savedBps || flatAmount !== savedFlat;
  const keeps = bpsOf(EXAMPLE, rateBps) + (flatAmount ?? 0);

  if (!isOwner) {
    return (
      <Panel title={`${name}’s cut`}>
        <Facts
          rows={[
            ['Percent of each order', savedBps ? `${percentText(savedBps)}%` : '—'],
            ['Fixed per order', savedFlat ? cedis(savedFlat) : '—'],
          ]}
        />
      </Panel>
    );
  }

  return (
    <Panel
      title={`${name}’s cut`}
      description="What it keeps from each order, so your reports show what you really make."
    >
      <form
        noValidate
        className="flex flex-col gap-4 border-t px-5 py-4"
        onSubmit={(event) => {
          event.preventDefault();
          saving.mutate({ platform: app.platform, rateBps: rateBps || null, flatAmount });
        }}
      >
        <div className={cn('grid items-start gap-4', wide && 'md:grid-cols-2')}>
          <NumberField
            label="Percent of each order"
            value={percent}
            onValueChange={setPercent}
            min={0}
            max={100}
            step={0.5}
            suffix="%"
            locale="en-GB"
            formatOptions={{ minimumFractionDigits: 0, maximumFractionDigits: 2 }}
          />
          <CediInput
            label="Fixed per order"
            value={flat}
            onChange={setFlat}
            quickAdd={[]}
            description="Some apps also take a set amount from every order."
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {keeps > 0 && keeps <= EXAMPLE ? (
            <>
              On a {cedis(EXAMPLE)} order, {name} keeps{' '}
              <span className="font-mono text-foreground">{cedis(keeps)}</span> and you get{' '}
              <span className="font-mono text-foreground">{cedis(EXAMPLE - keeps)}</span>.
            </>
          ) : (
            `With no cut set, ${name}’s sales show in full.`
          )}
        </p>
        {changed && (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPercent(savedBps / 100);
                setFlat(savedFlat);
              }}
            >
              Discard
            </Button>
            <Button type="submit" variant="secondary" size="sm" loading={saving.isPending}>
              Save cut
            </Button>
          </div>
        )}
      </form>
    </Panel>
  );
}

/* ---------------------------------------------------------------------------------------------
 * Prices
 * ------------------------------------------------------------------------------------------- */

const keyOf = (line: Pick<AppPriceLine, 'itemId' | 'variantId'>) =>
  `${line.itemId}/${line.variantId ?? ''}`;

function PricesPanel({ platform }: { platform: DeliveryPlatform }) {
  const { tenantId } = useSession();
  const prices = useQuery({
    queryKey: ['delivery-app-prices', tenantId, platform],
    queryFn: () => fetchAppPrices(platform),
  });
  const { name } = APP_INFO[platform];
  if (prices.isError) {
    return (
      <Alert tone="danger" title={`Couldn’t load your prices on ${name}`}>
        {prices.error.message}
      </Alert>
    );
  }
  if (!prices.data) return <Skeleton className="h-[32rem] rounded-(--radius-surface)" />;
  return (
    // Starts afresh when the saved prices change (after a save), not on every refetch, so a
    // reload when the window regains focus never wipes what's being typed.
    <PriceEditor
      key={prices.data.lines.map((line) => `${keyOf(line)}=${line.appPrice ?? ''}`).join()}
      platform={platform}
      lines={prices.data.lines}
    />
  );
}

/** A menu price and the app's (null: the menu price applies). */
type PricePair = { menu: number; app: number | null };

/** The usual raise over the menu, in whole percent (the median), or null when none is set. */
function usualRaise(pairs: PricePair[]): number | null {
  const raises = pairs
    .filter((pair) => pair.app !== null && pair.menu > 0)
    .map((pair) => ((pair.app ?? 0) - pair.menu) / pair.menu)
    .sort((a, b) => a - b);
  if (raises.length === 0) return null;
  return Math.round((raises[Math.floor(raises.length / 2)] ?? 0) * 100);
}

/** The saved prices in a few words: how many are set, and the usual raise. */
function pricesSummary(lines: AppPriceLine[], name: string): string {
  const pairs = lines.map((line) => ({ menu: line.menuPrice, app: line.appPrice }));
  const percent = usualRaise(pairs);
  if (percent === null) {
    return `Your menu prices for now. ${name} takes a cut, so many vendors charge a little more there.`;
  }
  const set = pairs.filter((pair) => pair.app !== null).length;
  const usual =
    percent === 0
      ? 'mostly the same as your menu'
      : percent > 0
        ? `mostly ${percent}% above your menu`
        : `mostly ${-percent}% below your menu`;
  const blank = set < lines.length ? ' Blank ones use your menu price.' : '';
  return `${set} of ${lines.length} set, ${usual}.${blank}`;
}

/** A folded category's line: how many items, and their usual price on the app as typed now. */
function categoryWords(itemCount: number, pairs: PricePair[]): string {
  const items = itemCount === 1 ? '1 item' : `${itemCount} items`;
  const percent = usualRaise(pairs);
  const prices =
    percent === null
      ? 'menu prices'
      : percent === 0
        ? 'same as menu'
        : percent > 0
          ? `mostly +${percent}%`
          : `mostly −${-percent}%`;
  return `${items} · ${prices}`;
}

/** Past this many lines (items and sizes), the categories start folded. */
const FOLD_AFTER = 20;

type ItemGroup = { itemId: string; itemName: string; lines: AppPriceLine[] };
type CategoryGroup = { name: string; items: ItemGroup[] };

/** Lines come in the menu's order: a heading per category, and an item's sizes under its name. */
function grouped(lines: AppPriceLine[]): CategoryGroup[] {
  const categories: CategoryGroup[] = [];
  for (const line of lines) {
    const name = line.categoryName ?? 'No category';
    let category = categories.at(-1);
    if (category?.name !== name) {
      category = { name, items: [] };
      categories.push(category);
    }
    const item = category.items.at(-1);
    if (item?.itemId === line.itemId) item.lines.push(line);
    else category.items.push({ itemId: line.itemId, itemName: line.itemName, lines: [line] });
  }
  return categories;
}

function PriceEditor({ platform, lines }: { platform: DeliveryPlatform; lines: AppPriceLine[] }) {
  const { name } = APP_INFO[platform];
  const reduceMotion = useReducedMotion();
  const initial = Object.fromEntries(
    lines.map((line) => [keyOf(line), line.appPrice === null ? '' : amountText(line.appPrice)]),
  );
  const [draft, setDraft] = useState(initial);
  const saving = useMutation({
    mutationFn: saveAppPrices,
    meta: { ok: `Prices on ${name} saved` },
    onSuccess: refreshDeliveryApps,
  });

  // A long menu starts with its categories folded (user decision, 12 Dec: past 20 lines).
  const categories = grouped(lines);
  const foldable = lines.length > FOLD_AFTER;
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const allOpen = categories.every((category) => open.has(category.name));
  const toggle = (category: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  const openAll = () => setOpen(new Set(categories.map((category) => category.name)));

  const textOf = (line: AppPriceLine) => draft[keyOf(line)] ?? '';
  const typedPrice = (line: AppPriceLine) =>
    textOf(line).trim() ? parseAmount(textOf(line)) : null;
  const isChanged = (line: AppPriceLine) => textOf(line).trim() !== initial[keyOf(line)];
  const changed = lines.filter(isChanged);
  const wrong = changed.filter((line) => textOf(line).trim() && parseAmount(textOf(line)) === null);
  const set = (line: AppPriceLine, text: string) =>
    setDraft((current) => ({ ...current, [keyOf(line)]: text }));
  // Filling every price opens every category, so nothing changes out of sight.
  const fillAll = (price: (line: AppPriceLine) => string) => {
    setDraft(Object.fromEntries(lines.map((line) => [keyOf(line), price(line)])));
    if (foldable) openAll();
  };

  const itemsOf = (category: CategoryGroup) => (
    <ul>
      {category.items.map((item) => {
        // An item with no sizes is a line of its own.
        const only = item.lines.length === 1 ? item.lines[0] : undefined;
        return only && !only.sizeName ? (
          <PriceRow
            key={item.itemId}
            line={only}
            title={item.itemName}
            appName={name}
            text={textOf(only)}
            changed={isChanged(only)}
            onChange={(text) => set(only, text)}
          />
        ) : (
          <li key={item.itemId}>
            <span className="block px-5 pt-2.5 pb-0.5 text-sm">{item.itemName}</span>
            <ul>
              {item.lines.map((line) => (
                <PriceRow
                  key={keyOf(line)}
                  line={line}
                  title={line.sizeName ?? item.itemName}
                  indent
                  appName={name}
                  text={textOf(line)}
                  changed={isChanged(line)}
                  onChange={(text) => set(line, text)}
                />
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
  const save = () =>
    saving.mutate({
      platform,
      prices: changed.map((line) => ({
        itemId: line.itemId,
        variantId: line.variantId,
        price: textOf(line).trim() ? parseAmount(textOf(line)) : null,
      })),
    });

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Panel
        title={`Prices on ${name}`}
        description={pricesSummary(lines, name)}
        action={
          lines.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {foldable && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => (allOpen ? setOpen(new Set()) : openAll())}
                >
                  {allOpen ? 'Fold all' : 'Open all'}
                </Button>
              )}
              <DropdownMenu
                label="Raise all prices"
                items={[
                  ...RAISES.map((percent) => ({
                    label: `Raise by ${percent}%`,
                    onSelect: () =>
                      fillAll((line) => amountText(raisedBy(line.menuPrice, percent))),
                  })),
                  {
                    label: 'Back to menu prices',
                    onSelect: () => fillAll(() => ''),
                    separatorBefore: true,
                  },
                ]}
              />
            </div>
          )
        }
      >
        {lines.length === 0 ? (
          <div className="border-t p-5">
            <EmptyState
              title="Nothing on your menu yet"
              description={`Add items to your menu, then set what they cost on ${name} here.`}
              action={
                <Link to="/menu" className="text-sm text-accent-strong hover:underline">
                  Open the menu
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,1fr)_7rem_9.5rem_3.5rem] gap-x-4 border-t px-5 py-2 text-xs text-muted-foreground md:grid"
            >
              <span>Item</span>
              <span className="text-right">Menu</span>
              <span>On {name}</span>
              <span />
            </div>
            {categories.map((category) => {
              if (!foldable) {
                return (
                  <section key={category.name} aria-label={category.name} className="border-t pb-2">
                    <h3 className="px-5 pt-4 pb-1 text-xs font-medium text-muted-foreground">
                      {category.name}
                    </h3>
                    {itemsOf(category)}
                  </section>
                );
              }
              const isOpen = open.has(category.name);
              const categoryLines = category.items.flatMap((item) => item.lines);
              const unsaved = categoryLines.some(isChanged);
              return (
                <section key={category.name} aria-label={category.name} className="border-t">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggle(category.name)}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium">{category.name}</span>
                        {unsaved && (
                          <span
                            aria-label="Unsaved changes"
                            className="size-1.5 shrink-0 rounded-full bg-primary"
                          />
                        )}
                      </span>
                      <span className="ml-auto shrink-0 text-sm text-muted-foreground">
                        {categoryWords(
                          category.items.length,
                          categoryLines.map((line) => ({
                            menu: line.menuPrice,
                            app: typedPrice(line),
                          })),
                        )}
                      </span>
                      <motion.span
                        aria-hidden
                        className="shrink-0 text-muted-foreground"
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={reduceMotion ? { duration: 0 } : motionTokens.spring.snappy}
                      >
                        <ChevronDown size={16} strokeWidth={1.75} />
                      </motion.span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="lines"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={reduceMotion ? { duration: 0 } : motionTokens.spring.smooth}
                        className="overflow-hidden"
                      >
                        <div className="pb-2">{itemsOf(category)}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              );
            })}
            <p className="border-t px-5 py-3 text-xs text-muted-foreground">
              Raised prices are rounded up to the next 50 pesewas. The tablet gets them at its next
              sync.
            </p>
          </>
        )}
      </Panel>

      <AnimatePresence>
        {changed.length > 0 && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, filter: 'blur(4px)' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-surface) border bg-card px-4 py-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)] md:bottom-4"
            role="region"
            aria-label="Unsaved prices"
          >
            <span className="text-sm" aria-live="polite">
              {wrong.length
                ? `${wrong.length === 1 ? 'One price isn’t' : `${wrong.length} prices aren’t`} an amount`
                : changed.length === 1
                  ? '1 price changed'
                  : `${changed.length} prices changed`}
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDraft(initial)}>
                Discard
              </Button>
              <Button
                size="sm"
                onClick={save}
                loading={saving.isPending}
                disabled={wrong.length > 0}
              >
                Save prices
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * One price: its name (an item, or a size under the item's name), the menu price, the app's
 * price, and how far apart they are, only once they differ.
 */
function PriceRow({
  line,
  title,
  indent = false,
  appName,
  text,
  changed,
  onChange,
}: {
  line: AppPriceLine;
  title: string;
  indent?: boolean;
  appName: string;
  text: string;
  changed: boolean;
  onChange: (text: string) => void;
}) {
  const typed = text.trim() ? parseAmount(text) : null;
  const label = line.sizeName ? `${line.itemName}, ${line.sizeName}` : line.itemName;
  const difference =
    typed !== null && typed !== line.menuPrice ? differenceWords(line.menuPrice, typed) : null;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-center gap-x-4 px-5 py-1.5 md:grid-cols-[minmax(0,1fr)_7rem_9.5rem_3.5rem]">
      <span className={cn('flex min-w-0 flex-col', indent && 'pl-4')}>
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <span className={cn('truncate', indent && 'text-text-secondary')}>{title}</span>
          {changed && (
            <span aria-label="Changed" className="size-1.5 shrink-0 rounded-full bg-primary" />
          )}
        </span>
        <span className="font-mono text-xs text-muted-foreground md:hidden">
          Menu {cedis(line.menuPrice)}
          {difference && ` · ${difference}`}
        </span>
      </span>
      <span className="hidden text-right font-mono text-sm text-muted-foreground md:block">
        {cedis(line.menuPrice)}
      </span>
      <MoneyField
        label={`${label} on ${appName}`}
        hideLabel
        value={text}
        onChange={onChange}
        placeholder="Same"
      />
      <span className="hidden text-right font-mono text-xs text-text-secondary md:block">
        {difference}
      </span>
    </li>
  );
}
