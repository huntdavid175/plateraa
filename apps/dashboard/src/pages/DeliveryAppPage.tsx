import { bpsOf, pesewas, type DeliveryPlatform } from '@brixx/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Button } from '@/components/arc/button/button';
import { ConfirmMorph } from '@/components/arc/confirm-morph/confirm-morph';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { Input } from '@/components/arc/input/input';
import { MoneyField, PlainField } from '@/components/app/money-field';
import { Panel } from '@/components/app/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  APP_INFO,
  differenceWords,
  fetchAppPrices,
  fetchDeliveryApps,
  parsePercent,
  percentText,
  platformOfSlug,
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
import { AppLogo, AppStatus } from './DeliveryAppsPage';

/** The quick raises, in percent. */
const RAISES = [10, 15, 20, 25];

/**
 * One delivery app (12 Dec, user request): connecting it (the owner asks, Brixx links the store on
 * the app's side), its cut, and the menu's prices on it, line by line. Prices are saved together
 * from the bar that rises once one changes; the rest save on their own.
 */
export function DeliveryAppPage() {
  const { app: slug = '' } = useParams();
  const platform = platformOfSlug(slug);
  const { tenantId } = useSession();
  const apps = useQuery({ queryKey: ['delivery-apps', tenantId], queryFn: fetchDeliveryApps });
  if (!platform) return <Navigate to="/delivery-apps" replace />;
  const app = apps.data?.apps.find((each) => each.platform === platform);
  const { name } = APP_INFO[platform];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <Link
        to="/delivery-apps"
        className="inline-flex items-center gap-2 self-start text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
        Delivery apps
      </Link>
      <header className="flex items-center gap-4">
        <AppLogo platform={platform} size="lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-2xl font-medium tracking-[-0.03em] md:text-3xl">
            {name}
          </h1>
          {app ? <AppStatus app={app} /> : <Skeleton className="h-4 w-40" />}
        </div>
      </header>

      {apps.isError && (
        <Alert tone="danger" title={`Couldn’t load ${name}`}>
          {apps.error.message}
        </Alert>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {app ? (
            <>
              <ConnectionPanel app={app} />
              <CutPanel key={JSON.stringify(app.commission)} app={app} />
            </>
          ) : (
            <>
              <Skeleton className="h-72 rounded-(--radius-surface)" />
              <Skeleton className="h-48 rounded-(--radius-surface)" />
            </>
          )}
        </div>
        <PricesPanel platform={platform} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------
 * Connection
 * ------------------------------------------------------------------------------------------- */

function ConnectionPanel({ app }: { app: DeliveryApp }) {
  const isOwner = useMe().capabilities.includes('settings.manage');
  const { name } = APP_INFO[app.platform];
  const [changing, setChanging] = useState(false);
  const removing = useMutation({
    mutationFn: () => removeLink(app.platform),
    meta: { ok: app.status === 'CONNECTED' ? `${name} disconnected` : 'Request cancelled' },
    onSuccess: refreshDeliveryApps,
  });

  if (app.status === 'CONNECTED') {
    return (
      <Panel title="Connection" description={`Orders from ${name} come straight to your tablet.`}>
        <Facts
          rows={[
            ['Store', app.storeRef ?? '—'],
            ['Connected', app.connectedAt ? shortDate(app.connectedAt.slice(0, 10)) : '—'],
            ['Last order', app.lastOrderAt ? ago(app.lastOrderAt) : 'None yet'],
          ]}
        />
        {isOwner && (
          <div className="border-t px-5 py-4">
            <ConfirmMorph
              label="Disconnect"
              tone="danger"
              prompt={`Stop ${name}’s orders reaching your tablet?`}
              confirmLabel="Disconnect"
              pendingLabel="Disconnecting"
              doneLabel="Disconnected"
              onConfirm={() => removing.mutateAsync()}
            />
          </div>
        )}
      </Panel>
    );
  }

  const requested = app.status === 'REQUESTED';
  return (
    <Panel
      title="Connection"
      description={`Brixx links your store on ${name} for you, so you never handle its keys.`}
    >
      <Steps
        steps={[
          {
            title: requested ? 'You asked Brixx to connect it' : 'You ask Brixx to connect it',
            detail: requested && app.requestedAt ? shortDate(app.requestedAt.slice(0, 10)) : null,
            state: requested ? 'done' : 'current',
          },
          {
            title: `Brixx links your store on ${name}`,
            detail: requested ? 'We may call you to check the store is yours.' : null,
            state: requested ? 'current' : 'next',
          },
          {
            title: 'Orders arrive on your tablet',
            detail: 'The counter accepts or declines each one.',
            state: 'next',
          },
        ]}
      />
      <div className="border-t px-5 py-4">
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
            <ConfirmMorph
              label="Cancel request"
              prompt={`Stop connecting ${name}?`}
              confirmLabel="Stop"
              pendingLabel="Cancelling"
              doneLabel="Cancelled"
              onConfirm={() => removing.mutateAsync()}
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
          {onCancel ? 'Save' : 'Ask Brixx to connect'}
        </Button>
      </div>
    </form>
  );
}

type Step = { title: string; detail: string | null; state: 'done' | 'current' | 'next' };

/** The way to a connected app, as a short line of steps: done, where it stands, still to come. */
function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col px-5 pb-5">
      {steps.map((step, index) => (
        <li
          key={step.title}
          aria-current={step.state === 'current' ? 'step' : undefined}
          className="relative flex gap-3 pb-5 last:pb-0"
        >
          {index < steps.length - 1 && (
            <span
              aria-hidden
              className={cn(
                'absolute top-6 bottom-1 left-[9.5px] w-px',
                step.state === 'done' ? 'bg-foreground' : 'bg-border',
              )}
            />
          )}
          <span
            aria-hidden
            className={cn(
              'relative mt-px flex size-5 shrink-0 items-center justify-center rounded-full',
              step.state === 'done' && 'bg-foreground text-background',
              step.state === 'current' && 'ring-2 ring-primary ring-inset',
              step.state === 'next' && 'ring-1 ring-border ring-inset',
            )}
          >
            {step.state === 'done' && <Check size={12} strokeWidth={2.5} />}
            {step.state === 'current' && <span className="size-2 rounded-full bg-primary" />}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span
              className={cn(
                'text-sm',
                step.state === 'next' ? 'text-muted-foreground' : 'font-medium',
              )}
            >
              <span className="sr-only">
                {step.state === 'done' ? 'Done: ' : step.state === 'current' ? 'Now: ' : 'Next: '}
              </span>
              {step.title}
            </span>
            {step.detail && <span className="text-sm text-muted-foreground">{step.detail}</span>}
          </div>
        </li>
      ))}
    </ol>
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

function CutPanel({ app }: { app: DeliveryApp }) {
  const isOwner = useMe().capabilities.includes('settings.manage');
  const { name } = APP_INFO[app.platform];
  const saved = {
    percent: app.commission.rateBps === null ? '' : percentText(app.commission.rateBps),
    flat: app.commission.flatAmount === null ? '' : amountText(app.commission.flatAmount),
  };
  const [percent, setPercent] = useState(saved.percent);
  const [flat, setFlat] = useState(saved.flat);
  const saving = useMutation({
    mutationFn: saveCommission,
    meta: { ok: `${name}’s cut saved` },
    onSuccess: refreshDeliveryApps,
  });

  const rateBps = percent.trim() ? parsePercent(percent) : null;
  const flatAmount = flat.trim() ? parseAmount(flat) : null;
  const percentProblem = percent.trim() && rateBps === null ? 'A percent from 0 to 100' : undefined;
  const flatProblem = flat.trim() && flatAmount === null ? 'An amount like 2.50' : undefined;
  const changed = percent.trim() !== saved.percent || flat.trim() !== saved.flat;
  const keeps = (rateBps ? bpsOf(EXAMPLE, rateBps) : 0) + (flatAmount ?? 0);

  if (!isOwner) {
    return (
      <Panel title={`${name}’s cut`}>
        <Facts
          rows={[
            ['Percent of each order', saved.percent ? `${saved.percent}%` : '—'],
            ['Fixed per order', app.commission.flatAmount ? cedis(app.commission.flatAmount) : '—'],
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
          if (percentProblem || flatProblem) return;
          saving.mutate({ platform: app.platform, rateBps, flatAmount });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <PlainField
            label="Percent"
            value={percent}
            onChange={setPercent}
            placeholder="0"
            inputMode="decimal"
            description={percentProblem}
          />
          <MoneyField
            label="Fixed per order"
            value={flat}
            onChange={setFlat}
            placeholder="0.00"
            description={flatProblem}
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
            `Left blank, ${name}’s sales show in full.`
          )}
        </p>
        {changed && (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPercent(saved.percent);
                setFlat(saved.flat);
              }}
            >
              Discard
            </Button>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              loading={saving.isPending}
              disabled={Boolean(percentProblem || flatProblem)}
            >
              Save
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

  const textOf = (line: AppPriceLine) => draft[keyOf(line)] ?? '';
  const changed = lines.filter((line) => textOf(line).trim() !== initial[keyOf(line)]);
  const wrong = changed.filter((line) => textOf(line).trim() && parseAmount(textOf(line)) === null);
  const set = (line: AppPriceLine, text: string) =>
    setDraft((current) => ({ ...current, [keyOf(line)]: text }));
  const raiseAll = (percent: number) =>
    setDraft(
      Object.fromEntries(
        lines.map((line) => [keyOf(line), amountText(raisedBy(line.menuPrice, percent))]),
      ),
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

  // Lines come in the menu's order; a heading starts each category.
  const groups: { name: string; lines: AppPriceLine[] }[] = [];
  for (const line of lines) {
    const category = line.categoryName ?? 'No category';
    const last = groups.at(-1);
    if (last?.name === category) last.lines.push(line);
    else groups.push({ name: category, lines: [line] });
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Panel
        title={`Prices on ${name}`}
        description={`${name} takes a cut, so many vendors charge a little more there. Blank uses your menu price.`}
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
            <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
              <span className="mr-1 text-sm text-muted-foreground">Raise every price by</span>
              {RAISES.map((percent) => (
                <Button
                  key={percent}
                  variant="secondary"
                  size="sm"
                  onClick={() => raiseAll(percent)}
                  aria-label={`Raise every price by ${percent}%`}
                  className="font-mono"
                >
                  +{percent}%
                </Button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDraft(Object.fromEntries(lines.map((line) => [keyOf(line), ''])))}
              >
                Use menu prices
              </Button>
            </div>
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,1fr)_6.5rem_9rem_4rem] gap-x-4 border-t px-5 py-2 text-xs text-muted-foreground md:grid"
            >
              <span>Item</span>
              <span className="text-right">Menu</span>
              <span>On {name}</span>
              <span className="text-right">Difference</span>
            </div>
            {groups.map((group) => (
              <section key={group.name} aria-label={group.name}>
                <h3 className="border-t bg-muted/40 px-5 py-1.5 text-xs font-medium text-text-secondary">
                  {group.name}
                </h3>
                <ul className="flex flex-col divide-y border-t">
                  {group.lines.map((line) => (
                    <PriceRow
                      key={keyOf(line)}
                      line={line}
                      appName={name}
                      text={textOf(line)}
                      changed={textOf(line).trim() !== initial[keyOf(line)]}
                      onChange={(text) => set(line, text)}
                    />
                  ))}
                </ul>
              </section>
            ))}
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

function PriceRow({
  line,
  appName,
  text,
  changed,
  onChange,
}: {
  line: AppPriceLine;
  appName: string;
  text: string;
  changed: boolean;
  onChange: (text: string) => void;
}) {
  const typed = text.trim() ? parseAmount(text) : null;
  const label = line.sizeName ? `${line.itemName}, ${line.sizeName}` : line.itemName;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-center gap-x-4 px-5 py-2 md:grid-cols-[minmax(0,1fr)_6.5rem_9rem_4rem]">
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <span className="truncate">
            {line.itemName}
            {line.sizeName && <span className="text-muted-foreground"> · {line.sizeName}</span>}
          </span>
          {changed && (
            <span aria-label="Changed" className="size-1.5 shrink-0 rounded-full bg-primary" />
          )}
        </span>
        <span className="font-mono text-xs text-muted-foreground md:hidden">
          Menu {cedis(line.menuPrice)}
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
        placeholder="Menu price"
      />
      <span
        className={cn(
          'hidden text-right font-mono text-xs md:block',
          typed === null ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {typed === null ? '—' : differenceWords(line.menuPrice, typed)}
      </span>
    </li>
  );
}
