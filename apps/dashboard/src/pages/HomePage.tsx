import { useQuery } from '@tanstack/react-query';
import { Clock, ReceiptText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { BarChart } from '@/components/arc/bar-chart/bar-chart';
import { Button } from '@/components/arc/button/button';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { Timeline, type TimelineEvent } from '@/components/arc/timeline/timeline';
import { Bento, Cedis, Tile } from '@/components/app/bento';
import { Change } from '@/components/app/change';
import { DayPicker } from '@/components/app/day-picker';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { fetchExpenses, shiftDays } from '../lib/expenses';
import { fetchDrawers, type Drawer } from '../lib/manager';
import { cedis, clock, hourLabel, hourRange, longDate, shortDate, todayHere } from '../lib/money';
import {
  FEED_TONES,
  fetchOrders,
  fetchRefundsOwed,
  itemWords,
  orderLine,
  PAYMENT_ICONS,
  paymentState,
  type OrderRow,
} from '../lib/orders';
import { busiestHour, fetchDay, type DaySummary } from '../lib/reports';
import { useSession } from '../lib/session';
import { alertTone, tabletAlertWords } from '../lib/tablet-alerts';
import { fetchTablets, type Tablet } from '../lib/team';
import { useNow } from '../lib/use-now';
import { kindWords } from '../lib/words';
import { useMe } from '../shell/Shell';
import { Page } from '../ui/Page';
import { PayoutDialog } from './money-dialogs';
import { SetupChecklist } from './SetupChecklist';

/** How many of the day's latest orders the feed shows. */
const FEED_SIZE = 8;

/**
 * Home: the day at a glance, kept clean (user request, 10 Oct: "too many charts"). What needs
 * someone comes first; then money in as the one big figure, plain-number tiles that each open
 * the rows behind them, the one chart that changes what you do today (orders by hour), and the
 * latest orders. Trends and shares live in Reports. Today, or any past day with `?date=`.
 */
export function HomePage() {
  const me = useMe();
  const { tenantId } = useSession();
  const [params, setParams] = useSearchParams();
  const here = todayHere();
  const picked = params.get('date');
  const isToday = !picked || picked >= here;
  const seesMoney = me.capabilities.includes('reports.revenue.view');
  const recordsRefunds = me.capabilities.includes('refunds.record');
  const recordsPayouts = me.capabilities.includes('payouts.record');
  // Is every tablet keeping up? Checked again every minute while Home is open.
  const tablets = useQuery({
    queryKey: ['tablets', tenantId],
    queryFn: fetchTablets,
    enabled: me.capabilities.includes('devices.manage'),
    refetchInterval: 60_000,
  });
  const drawers = useQuery({
    queryKey: ['drawers', tenantId],
    queryFn: fetchDrawers,
    enabled: recordsPayouts && isToday,
  });

  // Today is left to the server, which knows the business's own trading day.
  const day = useQuery({
    queryKey: ['day', tenantId, isToday ? 'today' : picked],
    queryFn: () => fetchDay(isToday ? undefined : picked!),
    enabled: seesMoney,
  });
  const date = isToday ? (day.data?.date ?? here) : picked!;
  // The same weekday a week earlier, to say how the day compares (user request, 19 Nov).
  const weekAgo = day.data ? shiftDays(day.data.date, -7) : null;
  const lastWeek = useQuery({
    queryKey: ['day', tenantId, weekAgo],
    queryFn: () => fetchDay(weekAgo!),
    enabled: seesMoney && weekAgo !== null,
  });
  const recent = useQuery({
    queryKey: ['orders', tenantId, { date: isToday ? undefined : picked, limit: FEED_SIZE }],
    queryFn: () => fetchOrders({ ...(isToday ? {} : { date: picked! }), limit: FEED_SIZE }),
  });
  const owed = useQuery({
    queryKey: ['refunds-owed', tenantId],
    queryFn: fetchRefundsOwed,
    enabled: recordsRefunds,
  });

  const pick = (value: string) =>
    setParams(value && value < here ? { date: value } : {}, { replace: true });
  const openDrawers = isToday ? (drawers.data ?? []) : [];

  return (
    <Page
      title={isToday ? 'Home' : shortDate(date)}
      subtitle={longDate(date)}
      actions={<DayPicker date={date} today={here} onPick={pick} />}
    >
      <div className="flex flex-col gap-4">
        <NeedsYou tablets={tablets.data} owed={owed.data} />
        {isToday && me.capabilities.includes('expenses.manage') && (
          <LogExpenses today={day.data?.date ?? here} soldToday={(recent.data?.length ?? 0) > 0} />
        )}
        {!seesMoney && (
          <Alert tone="info" title="Sales totals are hidden for you">
            The owner decides who sees them, on the Staff page.
          </Alert>
        )}
        {seesMoney && day.isError && (
          <Alert tone="danger" title="Couldn’t load the day’s figures">
            <div className="flex flex-col items-start gap-3">
              <p>{day.error.message}</p>
              <Button variant="secondary" size="sm" onClick={() => day.refetch()}>
                Try again
              </Button>
            </div>
          </Alert>
        )}

        {me.role === 'OWNER' && (
          // As wide as "Money in today", sitting right above it (user request, 24 Oct): the
          // bento's two of four columns on a laptop, less half its 1rem gap.
          <SetupChecklist
            staffId={me.staffId}
            tablets={tablets.data}
            className="lg:w-[calc(50%-0.5rem)]"
          />
        )}
        <Bento>
          {seesMoney && day.isPending && <MoneySkeleton />}
          {seesMoney && day.data && (
            <MoneyTiles
              day={day.data}
              isToday={isToday}
              lastWeek={lastWeek.data ? weekBefore(lastWeek.data, isToday) : null}
            />
          )}
          {seesMoney && day.data && <OrdersByHour day={day.data} isToday={isToday} />}
          <Feed
            orders={recent.data}
            loading={recent.isPending}
            error={recent.error?.message}
            date={isToday ? null : date}
            total={day.data?.orders}
          />
          {openDrawers.length > 0 && <OpenDrawers drawers={openDrawers} />}
        </Bento>
      </div>
    </Page>
  );
}

/** The day's figures each open the rows behind them, for that day. */
function dayLinks(date: string) {
  const oneDay = new URLSearchParams({ range: 'pick', from: date, to: date });
  return {
    orders: (filters: Record<string, string> = {}) =>
      `/orders?${new URLSearchParams({ date, ...filters })}`,
    expenses: `/expenses?${oneDay}`,
    reports: `/reports?${oneDay}`,
  };
}

/** How money in came: cash and mobile money (paying online counts as mobile money). */
const MONEY_IN = [
  { method: 'CASH', words: 'Cash', swatch: 'bg-foreground' },
  { method: 'LINK', words: 'Mobile money', swatch: 'bg-primary' },
] as const;

/**
 * Fewer orders than this by now last week and there's nothing fair to compare with: early in the
 * morning a single order against a third of one reads as "↑ 9,000%".
 */
const MIN_ORDERS_TO_COMPARE = 3;

/** The same weekday a week earlier, as Home compares with it. */
interface WeekBefore {
  moneyIn: number;
  orders: number;
  /** After "on": "last Thursday by now", "Thu 12 Nov". */
  against: string;
}

/**
 * Last week's figures to hold today's against. Today isn't over, so last week's same weekday
 * counts only up to this time of day (its hours before this one, and the share of this hour
 * that has passed), or a morning would always look worse than a whole day. A finished day is
 * held against the whole of the one a week before.
 */
function weekBefore(before: DaySummary, isToday: boolean): WeekBefore {
  if (!isToday) {
    return { moneyIn: before.moneyIn, orders: before.orders, against: shortDate(before.date) };
  }
  const now = new Date();
  const hour = now.getHours();
  const share = (rowHour: number) =>
    rowHour < hour ? 1 : rowHour === hour ? now.getMinutes() / 60 : 0;
  let moneyIn = 0;
  let orders = 0;
  for (const row of before.byHour) {
    moneyIn += row.moneyIn * share(row.hour);
    orders += row.orders * share(row.hour);
  }
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${before.date}T12:00:00Z`),
  );
  return { moneyIn, orders, against: `last ${weekday} by now` };
}

function MoneyTiles({
  day,
  isToday,
  lastWeek,
}: {
  day: DaySummary;
  isToday: boolean;
  lastWeek: WeekBefore | null;
}) {
  const links = dayLinks(day.date);
  const compared = lastWeek && lastWeek.orders >= MIN_ORDERS_TO_COMPARE ? lastWeek : null;
  const parts = MONEY_IN.map((part) => ({
    ...part,
    amount: day.byMethod.find((row) => row.method === part.method)?.amount ?? 0,
  }));
  const partsTotal = parts.reduce((sum, part) => sum + part.amount, 0);
  const takings = day.moneyIn + day.notYetCollected;
  // Optional for the minutes Vercel has this page out before Render has the API that sends it.
  const awaiting = day.awaiting as typeof day.awaiting | undefined;
  const collected = takings > 0 ? Math.round((day.moneyIn / takings) * 100) : null;

  return (
    <>
      {/* The one big tile. */}
      <Tile
        title={isToday ? 'Money in today' : 'Money in'}
        to={links.orders({ method: 'CASH,LINK' })}
        toLabel="Open the orders that paid"
        className="col-span-2 lg:row-span-2"
      >
        <div className="flex flex-col gap-1">
          <Cedis amount={day.moneyIn} big />
          <span className="text-sm text-muted-foreground">
            From {day.orders === 1 ? '1 order' : `${day.orders} orders`}
          </span>
          {compared && (
            <Change
              now={day.moneyIn}
              before={compared.moneyIn}
              against={compared.against}
              className="mt-1 text-sm"
            />
          )}
        </div>
        {partsTotal > 0 && (
          <div className="mt-auto flex flex-col gap-3">
            <div
              role="img"
              aria-label={parts.map((part) => `${part.words} ${cedis(part.amount)}`).join(', ')}
              className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
            >
              {parts
                .filter((part) => part.amount > 0)
                .map((part) => (
                  <div
                    key={part.method}
                    className={part.swatch}
                    style={{ width: `${(part.amount / partsTotal) * 100}%` }}
                  />
                ))}
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {parts.map((part) => (
                <li key={part.method}>
                  <Link
                    to={links.orders({ method: part.method })}
                    className="flex items-center gap-2 text-sm hover:underline"
                  >
                    <span className={cn('size-2 rounded-full', part.swatch)} aria-hidden />
                    <span className="text-text-secondary">{part.words}</span>
                    <span className="font-mono">{cedis(part.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Tile>

      <Tile title="Orders" to={links.orders()} toLabel="Open the day’s orders">
        <span className="font-heading text-2xl leading-none tracking-[-0.03em] tabular-nums">
          {day.orders}
        </span>
        {compared && (
          <Change now={day.orders} before={compared.orders} against={compared.against} />
        )}
        {awaiting && awaiting.orders > 0 && (
          <span className="text-xs text-muted-foreground">
            {awaiting.orders === 1 ? '1 more' : `${awaiting.orders} more`} waiting for payment ·{' '}
            {cedis(awaiting.amount)}
          </span>
        )}
      </Tile>

      <Tile
        title={isToday ? 'Profit today' : 'Profit'}
        to={links.reports}
        toLabel="Open the day’s report"
      >
        <Cedis amount={day.profit} />
        <span className="text-xs text-muted-foreground">
          {day.moneyOut === 0 && day.orders > 0
            ? 'No expenses recorded yet'
            : day.commissionEstimate > 0
              ? 'After expenses and commission'
              : 'After expenses'}
        </span>
      </Tile>

      <Tile
        title="Not yet collected"
        to={
          day.platformOwed > 0 && day.unpaid === 0
            ? links.orders({ method: 'PLATFORM' })
            : links.orders({ paid: 'UNPAID' })
        }
        toLabel="Open the unpaid orders"
        tone={day.unpaid > 0 ? 'warning' : undefined}
      >
        <Cedis amount={day.notYetCollected} />
        <span className="text-xs text-muted-foreground">
          {day.platformOwed > 0
            ? `${cedis(day.platformOwed)} from Bolt and Chowdeck`
            : collected === null
              ? 'Nothing to collect yet'
              : `${collected}% of the day’s takings is in`}
        </span>
      </Tile>

      <Tile title="Money out" to={links.expenses} toLabel="Open the day’s expenses">
        <Cedis amount={day.moneyOut} />
        <span className="text-xs text-muted-foreground">{cedis(day.left)} left after it</span>
      </Tile>
    </>
  );
}

function MoneySkeleton() {
  return (
    <>
      <Skeleton
        className="col-span-2 h-56 rounded-(--radius-surface) lg:row-span-2 lg:h-auto"
        aria-label="Loading the day’s figures"
      />
      {[0, 1, 2, 3].map((tile) => (
        <Skeleton key={tile} className="h-28 rounded-(--radius-surface)" />
      ))}
    </>
  );
}

/** Orders in each hour, from the first to the last, with the busiest named above. */
function OrdersByHour({ day, isToday }: { day: DaySummary; isToday: boolean }) {
  const busiest = busiestHour(day.byHour);
  const bars = useMemo(() => {
    const counts = new Map(day.byHour.filter((r) => r.orders > 0).map((r) => [r.hour, r.orders]));
    if (counts.size === 0) return [];
    const hours = [...counts.keys()];
    const out = [];
    for (let hour = Math.min(...hours); hour <= Math.max(...hours); hour++) {
      out.push({
        key: String(hour),
        label: hourRange(hour),
        axisLabel: hourLabel(hour),
        value: counts.get(hour) ?? 0,
      });
    }
    return out;
  }, [day.byHour]);

  return (
    <Tile
      title={busiest ? `Busiest ${hourRange(busiest.hour)}` : 'Orders by hour'}
      className="col-span-2"
    >
      {bars.length > 0 ? (
        <BarChart
          data={bars}
          label="Orders"
          period={isToday ? 'Today, by hour' : 'By hour'}
          unit="orders"
          averageLabel="An hour, on average"
          valueLabel="Orders"
          categoryLabel="Hour"
          height={160}
        />
      ) : (
        <EmptyState
          icon={<Clock size={24} strokeWidth={1.75} />}
          title={isToday ? 'No orders yet today' : 'No orders on this day'}
          description={
            isToday
              ? 'Your busiest hours show here as orders come in.'
              : 'Nothing was ordered on this day.'
          }
        />
      )}
    </Tile>
  );
}

/** The day's latest orders as a feed, newest first; each opens to its items and a link. */
function Feed({
  orders,
  loading,
  error,
  date,
  total,
}: {
  orders: OrderRow[] | undefined;
  loading: boolean;
  error: string | undefined;
  date: string | null;
  total: number | undefined;
}) {
  const now = useNow();
  const back = date
    ? { back: `/?date=${date}`, label: shortDate(date) }
    : { back: '/', label: 'Home' };
  const events: TimelineEvent[] = (orders ?? []).map((order) => {
    const state = paymentState(order);
    const Icon = PAYMENT_ICONS[state.key];
    return {
      id: order.id,
      at: order.takenAt,
      title: `${order.displayNumber}, ${kindWords(order).toLowerCase()}: ${cedis(order.total)}, ${state.label.toLowerCase()}`,
      ...(order.takenBy ? { actor: order.takenBy } : {}),
      // The time is already on the right; this line says what was ordered.
      meta: orderLine(order.items),
      tone: FEED_TONES[state.tone],
      icon: <Icon />,
      detail: (
        <div className="flex flex-col items-start gap-2 text-sm">
          <ul className="flex flex-col gap-0.5">
            {order.items.map((item, index) => (
              <li key={index}>{itemWords(item)}</li>
            ))}
          </ul>
          <Link
            to={`/orders/${order.id}`}
            state={back}
            className="font-medium text-accent-strong underline-offset-2 hover:underline"
          >
            Open order {order.displayNumber}
          </Link>
        </div>
      ),
    };
  });

  return (
    <Tile
      title={date ? 'Latest orders' : 'What’s happening'}
      to={date ? `/orders?date=${date}` : '/orders'}
      toLabel={total !== undefined ? `Open all ${total} orders` : 'Open the orders'}
      className="col-span-2"
    >
      {loading && (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-10 w-full" />
          ))}
        </div>
      )}
      {error && (
        <Alert tone="danger" title="Couldn’t load the orders">
          {error}
        </Alert>
      )}
      {orders && orders.length === 0 && (
        <EmptyState
          icon={<ReceiptText size={24} strokeWidth={1.75} />}
          title={date ? 'No orders on this day' : 'No orders yet today'}
          description="Orders from the tablet and your online store show here as they come in."
        />
      )}
      {events.length > 0 && (
        <Timeline
          events={events}
          now={now}
          label="The day’s latest orders"
          timeZone="Africa/Accra"
          locale="en-GB"
          maxHeight={420}
          headingLevel={3}
        />
      )}
    </Tile>
  );
}

/**
 * What needs someone, at the very top: refunds to give back and tablets that aren't keeping up.
 * Nothing shows when nothing needs anyone.
 */
function NeedsYou({
  tablets,
  owed,
}: {
  tablets?: Tablet[] | undefined;
  owed?: OrderRow[] | undefined;
}) {
  const alerts = (tablets ?? []).flatMap((tablet) =>
    tablet.alerts.map((alert) => ({ key: `${tablet.id}-${alert.kind}`, tablet, alert })),
  );
  const refunds = owed ?? [];
  const [first] = refunds;
  if (!first && alerts.length === 0) return null;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {first && (
        <Alert
          tone="danger"
          title={refunds.length === 1 ? '1 refund owed' : `${refunds.length} refunds owed`}
        >
          <p>
            {refunds.length === 1
              ? `${cedis(first.refundOwed)} back for order ${first.displayNumber}. `
              : 'Give the money back, then record it. '}
            <Link to="/refunds" className="font-medium underline underline-offset-2">
              Open refunds
            </Link>
          </p>
        </Alert>
      )}
      {alerts.map(({ key, tablet, alert }) => (
        <Alert
          key={key}
          tone={alertTone(alert) === 'red' ? 'danger' : 'warning'}
          title={`${tablet.name} needs a look`}
        >
          <p>
            {tabletAlertWords(tablet.name, alert)}{' '}
            <Link to="/staff" className="font-medium underline underline-offset-2">
              See tablets
            </Link>
          </p>
        </Alert>
      ))}
    </div>
  );
}

/** Where "Not today" on the expenses reminder is kept, per business, until the day ends. */
const quietKey = (tenantId: string | null) => `brixx.expenses-quiet.${tenantId ?? ''}`;

function quietOn(tenantId: string | null): string | null {
  try {
    return localStorage.getItem(quietKey(tenantId));
  } catch {
    return null; // storage blocked: the reminder simply shows
  }
}

/**
 * The reminder to record money out (user request, 1 Dec). Profit is only as true as the expenses
 * behind it, and a vendor buys at the market most days, so it shows to whoever records expenses
 * when the business sold today or yesterday but nothing was spent on either day. The week it
 * looks at is the Expenses page's own, so the two share what they load. "Not today" hides it
 * on this browser until tomorrow.
 */
function LogExpenses({ today, soldToday }: { today: string; soldToday: boolean }) {
  const { tenantId } = useSession();
  const navigate = useNavigate();
  const yesterday = shiftDays(today, -1);
  const week = { from: shiftDays(today, -6), to: today };
  const [quiet, setQuiet] = useState(() => quietOn(tenantId) === today);
  const expenses = useQuery({
    queryKey: ['expenses', tenantId, week],
    queryFn: () => fetchExpenses(week),
    enabled: !quiet,
  });
  const recent = expenses.data?.some((expense) => expense.spentOn >= yesterday) ?? true;
  // Yesterday's orders only matter when today has none yet: early in the morning, or a quiet day.
  const soldYesterday = useQuery({
    queryKey: ['orders', tenantId, { date: yesterday, limit: 1 }],
    queryFn: () => fetchOrders({ date: yesterday, limit: 1 }),
    enabled: !quiet && !soldToday && !recent,
  });
  const sold = soldToday || (soldYesterday.data?.length ?? 0) > 0;
  if (quiet || recent || !sold) return null;

  // The list comes newest first.
  const last = expenses.data?.[0]?.spentOn;
  const hush = () => {
    try {
      localStorage.setItem(quietKey(tenantId), today);
    } catch {
      // storage blocked: hidden until the page loads again
    }
    setQuiet(true);
  };
  return (
    <Alert
      tone="warning"
      title={
        last ? `No expenses recorded since ${shortDate(last)}` : 'No expenses recorded this week'
      }
      className="lg:w-[calc(50%-0.5rem)]"
    >
      <span className="flex flex-col items-start gap-3">
        <span>
          Add what you spent, like the market, gas, transport and wages, so your profit is right.
        </span>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => navigate('/expenses?add=1')}>
            Add expense
          </Button>
          <Button variant="ghost" size="sm" onClick={hush}>
            Not today
          </Button>
        </span>
      </span>
    </Alert>
  );
}

/** The tablets' open drawers. Payouts are recorded here: the tablet can't record them. */
function OpenDrawers({ drawers }: { drawers: Drawer[] }) {
  const [paying, setPaying] = useState<Drawer | null>(null);
  return (
    <Tile title="Open drawers" className="col-span-2">
      <ul className="flex flex-col gap-3">
        {drawers.map((drawer) => (
          <li key={drawer.shiftId} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">{drawer.deviceName}</span>
              <span className="text-xs text-muted-foreground">
                Since {clock(drawer.openedAt)}
                {drawer.openedBy ? ` by ${drawer.openedBy}` : ''}
                {drawer.expectedCash !== null ? `, ${cedis(drawer.expectedCash)} in it` : ''}
              </span>
            </span>
            <Button variant="secondary" size="sm" onClick={() => setPaying(drawer)}>
              Record payout
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Cash paid out of a drawer is recorded here. The tablet can’t record it.
      </p>
      {paying && <PayoutDialog drawer={paying} onClose={() => setPaying(null)} />}
    </Tile>
  );
}
