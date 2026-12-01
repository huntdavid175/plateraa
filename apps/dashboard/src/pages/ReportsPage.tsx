import { DRAWER_TOLERANCE, drawerResult } from '@brixx/shared';
import { useQuery } from '@tanstack/react-query';
import {
  Banknote,
  ChevronRight,
  Clock,
  Coins,
  Percent,
  ReceiptText,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { ActivityHeatmap } from '@/components/arc/activity-heatmap/activity-heatmap';
import { Alert } from '@/components/arc/alert/alert';
import { Avatar } from '@/components/arc/avatar/avatar';
import { Badge } from '@/components/arc/badge/badge';
import { BarChart } from '@/components/arc/bar-chart/bar-chart';
import { DonutChart } from '@/components/arc/donut-chart/donut-chart';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { LineChart } from '@/components/arc/line-chart/line-chart';
import { Sparkline } from '@/components/arc/sparkline/sparkline';
import { Bento, Cedis, Tile, TileRows } from '@/components/app/bento';
import { DAY_MS, DayRangePicker, useDayRange, type Range } from '@/components/app/day-range';
import { Change } from '@/components/app/change';
import { PanelLine } from '@/components/app/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { lastMonth, shiftDays } from '../lib/expenses';
import { marginOf, marginTone } from '../lib/menu';
import { cedis, hourLabel, hourRange, longDate, shortDate, chartCedis } from '../lib/money';
import type { BackTo } from '../lib/orders';
import { busiestHour, fetchPeriod, type Period } from '../lib/reports';
import { useSession } from '../lib/session';
import { useMe } from '../shell/Shell';
import { EXPENSE_WORDS, METHOD_WORDS, TYPE_WORDS } from '../lib/words';
import { Page } from '../ui/Page';
import { ReportDays } from './report-days';
import { StoreSourceTiles } from './store-sources';

/**
 * The days a report is held against, and how to say them after "on": the 7 days before the last
 * 7; the same days last month for this month so far; the month before for last month; and as
 * many days again before picked days.
 */
function beforeOf(
  range: Range,
  from: string,
  to: string,
): { from: string; to: string; words: string } {
  if (range === 'month') {
    const start = lastMonth(from);
    // The same days of last month, as far as it has them (the 31st of a 30-day month stops at the 30th).
    const sameDay = `${start.from.slice(0, 8)}${to.slice(8)}`;
    return {
      from: start.from,
      to: sameDay < start.to ? sameDay : start.to,
      words: 'the same days last month',
    };
  }
  if (range === 'last') return { ...lastMonth(from), words: 'the month before' };
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  return {
    from: shiftDays(from, -days),
    to: shiftDays(from, -1),
    words: days === 1 ? 'the day before' : `the ${days} days before`,
  };
}

const orderWords = (orders: number) => (orders === 1 ? '1 order' : `${orders} orders`);

/**
 * Money over a range of days (plan.md §3.2). Only for people allowed to see sales. The range
 * lives in the address (`?range=`, and `from`/`to` for picked days), so a report can be shared.
 */
export function ReportsPage() {
  const { tenantId } = useSession();
  const { search } = useLocation();
  const days = useDayRange();
  const { range, from, to, problem } = days;

  const period = useQuery({
    queryKey: ['period', tenantId, from, to],
    queryFn: () => fetchPeriod(from, to),
    enabled: !problem,
  });
  // The period before, to say how this one compares (user request, 19 Nov).
  const before = beforeOf(range, from, to);
  const earlier = useQuery({
    queryKey: ['period', tenantId, before.from, before.to],
    queryFn: () => fetchPeriod(before.from, before.to),
    enabled: !problem,
  });

  return (
    <Page title="Reports" subtitle={`${longDate(from)} to ${longDate(to)}`}>
      <div className="flex flex-col gap-6">
        <DayRangePicker days={days} />
        {problem && (
          <Alert tone="warning" title="Those days don’t work">
            {problem}
          </Alert>
        )}
        {!problem && period.isPending && (
          <div className="flex flex-col gap-6" aria-busy="true">
            <Skeleton className="h-28 w-full rounded-(--radius-surface)" />
            <div className="grid gap-6 md:grid-cols-2">
              <Skeleton className="h-56 w-full rounded-(--radius-surface)" />
              <Skeleton className="h-56 w-full rounded-(--radius-surface)" />
            </div>
          </div>
        )}
        {period.isError && (
          <Alert tone="danger" title="Couldn’t load the report">
            {period.error.message}
          </Alert>
        )}
        {!problem && period.data && (
          <Report
            period={period.data}
            before={earlier.data ? { totals: earlier.data.totals, words: before.words } : null}
            back={{ back: `/reports${search}`, label: 'Reports' }}
          />
        )}
      </div>
    </Page>
  );
}

/** The orders or expenses behind a figure, for the report's days. */
function linksFor(period: Period) {
  const days = { from: period.from, to: period.to };
  return {
    orders: (filters: Record<string, string> = {}) =>
      `/orders?${new URLSearchParams({ ...days, ...filters })}`,
    expenses: (filters: Record<string, string> = {}) =>
      `/expenses?${new URLSearchParams({ range: 'pick', ...days, ...filters })}`,
  };
}

/** "GH₵1.2K" on a chart's value axis (the values are pesewas). */
const compactCedis = (pesewas: number) =>
  `GH₵${new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(pesewas / 100)}`;

/** One value per day of the report, oldest first, with the day names for scrubbing. */
function series(period: Period, pick: (day: Period['byDay'][number]) => number) {
  return {
    data: period.byDay.map(pick),
    labels: period.byDay.map((day) => shortDate(day.date)),
  };
}

function Report({
  period,
  before,
  back,
}: {
  period: Period;
  /** The period before, once it's loaded. */
  before: { totals: Period['totals']; words: string } | null;
  back: BackTo;
}) {
  const { totals } = period;
  const links = linksFor(period);
  const busiest = busiestHour(period.byHour);
  const days = period.byDay.length;
  const trends = {
    sales: series(period, (d) => d.sales),
    moneyIn: series(period, (d) => d.moneyIn),
    moneyOut: series(period, (d) => d.moneyOut),
    left: series(period, (d) => d.moneyIn - d.moneyOut),
  };
  const hourBars = (() => {
    const counts = new Map(
      period.byHour.filter((r) => r.orders > 0).map((r) => [r.hour, r.orders]),
    );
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
  })();

  return (
    <Bento>
      <FigureTile
        title="Sales"
        amount={totals.sales}
        note={orderWords(totals.orders)}
        to={links.orders()}
        trend={days > 1 ? trends.sales : null}
        change={before && { before: before.totals.sales, words: before.words }}
      />
      <FigureTile
        title="Money in"
        amount={totals.moneyIn}
        note="Cash and mobile money"
        to={links.orders({ method: 'CASH,LINK' })}
        trend={days > 1 ? trends.moneyIn : null}
        change={before && { before: before.totals.moneyIn, words: before.words }}
      />
      <FigureTile
        title="Money out"
        amount={totals.moneyOut}
        note="Expenses and payouts"
        to={links.expenses()}
        trend={days > 1 ? trends.moneyOut : null}
        change={before && { before: before.totals.moneyOut, words: before.words, upIsGood: false }}
      />
      <FigureTile
        title="Profit"
        amount={totals.profit}
        note={
          totals.moneyOut === 0 && totals.moneyIn > 0 ? 'No expenses recorded' : 'After expenses'
        }
        trend={days > 1 ? trends.left : null}
        change={before && { before: before.totals.profit, words: before.words }}
        tone={totals.profit < 0 ? 'danger' : 'success'}
      />

      {days > 1 && (
        <Tile title="Day by day" className="col-span-2 lg:col-span-4">
          <LineChart
            label="Sales and money out, day by day"
            height={240}
            formatValue={(value) => cedis(value)}
            formatTick={compactCedis}
            categoryLabel="Day"
            series={[
              { key: 'sales', label: 'Sales' },
              { key: 'out', label: 'Money out', dashed: true },
            ]}
            data={period.byDay.map((day) => ({
              key: day.date,
              label: longDate(day.date),
              axisLabel: shortDate(day.date),
              values: { sales: day.sales, out: day.moneyOut },
            }))}
          />
        </Tile>
      )}

      <ProfitAndLoss totals={totals} links={links} />

      <Tile title="Best sellers" className="col-span-2">
        {period.byItem.length === 0 ? (
          <EmptyState
            icon={<Trophy size={24} strokeWidth={1.75} />}
            title="No sales on these days"
            description="Your best-selling items show here once orders come in."
          />
        ) : (
          <BestSellers items={period.byItem} itemLink={(name) => links.orders({ item: name })} />
        )}
      </Tile>

      <Tile title="Margin by dish" className="col-span-2 lg:col-span-4">
        <DishMargins items={period.byItem} itemLink={(name) => links.orders({ item: name })} />
      </Tile>

      <Tile
        title={busiest ? `Busiest ${hourRange(busiest.hour)}` : 'Busy hours'}
        className={days >= 28 ? 'col-span-2' : 'col-span-2 lg:col-span-4'}
      >
        {hourBars.length > 0 ? (
          <BarChart
            data={hourBars}
            label="Orders"
            period="Over these days, by hour"
            unit="orders"
            averageLabel="An hour, on average"
            valueLabel="Orders"
            categoryLabel="Hour"
            height={170}
          />
        ) : (
          <EmptyState
            icon={<Clock size={24} strokeWidth={1.75} />}
            title="No orders on these days"
            description="The busiest hours show here once orders come in."
          />
        )}
      </Tile>

      {/* A grid of days says something over weeks, not over a few days. */}
      {days >= 28 && (
        <Tile title="Busy days" className="col-span-2">
          <ActivityHeatmap
            label="Orders each day"
            period="these days"
            unit={{ one: 'order', other: 'orders' }}
            weekStartsOn={1}
            locale="en-GB"
            days={period.byDay.map((day) => ({ date: day.date, count: day.orders }))}
          />
        </Tile>
      )}

      <Tile title="How they paid" className="col-span-2">
        {period.byMethod.length === 0 ? (
          <EmptyState
            icon={<Banknote size={24} strokeWidth={1.75} />}
            title="No payments on these days"
            description="Cash and mobile money show here once orders are paid."
          />
        ) : (
          <DonutChart
            label="Money in by how it was paid"
            size={200}
            thickness={18}
            formatValue={chartCedis}
            totalLabel="Paid"
            data={period.byMethod.map((row) => ({
              key: row.method,
              label: METHOD_WORDS[row.method],
              value: row.amount,
            }))}
          />
        )}
      </Tile>

      <Tile title="Expenses by kind" to={links.expenses()} className="col-span-2">
        {period.byCategory.length === 0 ? (
          <EmptyState
            icon={<Wallet size={24} strokeWidth={1.75} />}
            title="Nothing spent on these days"
            description="Money out shows here by kind once expenses are recorded."
          />
        ) : (
          <DonutChart
            label="Money out by kind"
            size={200}
            thickness={18}
            formatValue={chartCedis}
            totalLabel="Spent"
            data={period.byCategory.map((row) => ({
              key: row.category,
              label: EXPENSE_WORDS[row.category],
              value: row.amount,
            }))}
          />
        )}
      </Tile>

      <Tile title="Dine-in, pickup and delivery" to={links.orders()} className="col-span-2">
        {period.byType.length === 0 ? (
          <EmptyState
            icon={<ReceiptText size={24} strokeWidth={1.75} />}
            title="No orders on these days"
            description="Dine-in, pickup and delivery sales show here once orders come in."
          />
        ) : (
          <DonutChart
            label="Sales by order type"
            size={200}
            thickness={18}
            formatValue={chartCedis}
            totalLabel="Sales"
            data={period.byType.map((row) => ({
              key: row.type,
              label: TYPE_WORDS[row.type],
              value: row.sales,
            }))}
          />
        )}
      </Tile>

      <StoreSourceTiles
        from={period.from}
        to={period.to}
        ordersLink={links.orders({ source: 'STOREFRONT' })}
      />

      <Tile title="Staff" className="col-span-2">
        {period.staff.length === 0 ? (
          <EmptyState
            icon={<Users size={24} strokeWidth={1.75} />}
            title="No orders on these days"
            description="Each person’s orders and sales show here once they take orders."
          />
        ) : (
          <TileRows>
            {period.staff.map((row) => (
              <PanelLine
                key={row.staffId}
                label={
                  <span className="flex items-center gap-3">
                    <Avatar name={row.name} size="sm" />
                    {row.name}
                  </span>
                }
                note={
                  row.cash > 0
                    ? `${orderWords(row.orders)}, ${cedis(row.cash)} cash taken`
                    : orderWords(row.orders)
                }
                value={cedis(row.sales)}
                to={links.orders({ staff: row.staffId })}
              />
            ))}
          </TileRows>
        )}
      </Tile>

      {/* A summary; every close, and who was on the drawers, are on the Cash page. */}
      <Tile
        title="Drawer closes"
        to={back.back.replace(/^\/reports/, '/cash')}
        toLabel="Open the drawer closes on the Cash page"
        className="col-span-2 lg:col-span-4"
      >
        {period.drawerCloses.length === 0 ? (
          <EmptyState
            icon={<Coins size={24} strokeWidth={1.75} />}
            title="No drawer closed on these days"
            description="Each close shows on the Cash page with the cash expected, counted and the difference."
          />
        ) : (
          <DrawerSummary
            closes={period.drawerCloses}
            to={back.back.replace(/^\/reports/, '/cash')}
          />
        )}
      </Tile>

      {/* Day by day, ten to a page; each day opens its orders. */}
      <ReportDays key={`${period.from}-${period.to}`} period={period} back={back} />
    </Bento>
  );
}

/** Short, over and exact over the report's days, each opening the Cash page for them. */
/** An amount with a real minus sign (−, not a hyphen), and no sign at all on nothing. */
const signed = (sign: '+' | '−', amount: number) =>
  amount === 0 ? cedis(0) : `${sign}${cedis(Math.abs(amount))}`;

/** A whole percentage, for words and bar lengths; the amounts stay pesewas. */
const percentOf = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

/**
 * Profit and loss (28 Nov, user request: "is this the best way?"). Profit is the answer, so it
 * leads, in green or red, with the share of what came in that was kept. One bar shows where the
 * money went: kept as profit, purchases, other expenses. The sums sit underneath, quieter, each
 * with its bar colour. In a loss the bar is the money spent, with the part beyond what came in red.
 */
function ProfitAndLoss({
  totals,
  links,
}: {
  totals: Period['totals'];
  links: ReturnType<typeof linksFor>;
}) {
  const platform = totals.platformOwed - totals.commissionEstimate;
  // Everything that came in (or is owed), which the expenses and the profit split between them.
  const earned = totals.moneyIn + platform;
  const loss = totals.profit < 0;
  const parts = loss
    ? [
        {
          key: 'covered',
          label: 'Covered by money in',
          amount: earned,
          colour: 'bg-foreground/25',
        },
        { key: 'over', label: 'More than came in', amount: -totals.profit, colour: 'bg-danger' },
      ]
    : [
        { key: 'profit', label: 'Kept as profit', amount: totals.profit, colour: 'bg-success' },
        {
          key: 'purchases',
          label: 'Purchases',
          amount: totals.purchases,
          colour: 'bg-foreground/35',
        },
        {
          key: 'other',
          label: 'Other expenses',
          amount: totals.otherExpenses,
          colour: 'bg-foreground/15',
        },
      ];
  const whole = loss ? totals.moneyOut : earned;
  const shown = parts.filter((part) => part.amount > 0);
  const label = (text: string, colour?: string) => (
    <span className="flex min-w-0 items-center gap-2.5 text-text-secondary">
      {colour && <span className={cn('size-2 shrink-0 rounded-full', colour)} aria-hidden />}
      <span className="truncate">{text}</span>
    </span>
  );

  return (
    <Tile title="Profit and loss" className="col-span-2">
      <div className="flex flex-col gap-1">
        <span
          className={cn(
            'font-heading text-3xl leading-none font-medium tracking-[-0.03em] tabular-nums',
            loss ? 'text-danger' : totals.profit > 0 && 'text-success',
          )}
        >
          {loss ? signed('−', totals.profit) : cedis(totals.profit)}
        </span>
        <span className="text-xs text-muted-foreground">
          {loss
            ? `A loss: ${cedis(totals.moneyOut)} went out, ${cedis(earned)} came in`
            : earned > 0
              ? `Profit, ${percentOf(totals.profit, earned)}% of what came in`
              : 'Nothing came in on these days'}
        </span>
        {earned > 0 && totals.moneyOut === 0 && (
          // The reminder to record money out (1 Dec): with none, all of it reads as profit.
          <span className="text-xs text-text-secondary">
            No expenses recorded for these days, so this counts everything that came in as profit.{' '}
            <Link
              to={links.expenses()}
              className="font-medium text-foreground underline underline-offset-2"
            >
              Add expenses
            </Link>
          </span>
        )}
      </div>
      {shown.length > 0 && (
        <div
          role="img"
          aria-label={shown
            .map((part) => `${part.label} ${percentOf(part.amount, whole)}%`)
            .join(', ')}
          className="flex h-2.5 gap-0.5 overflow-hidden rounded-full"
        >
          {shown.map((part) => (
            <span
              key={part.key}
              className={cn('h-full first:rounded-l-full last:rounded-r-full', part.colour)}
              // At least a sliver, so a small part still shows.
              style={{ flexGrow: Math.max(part.amount, whole / 50), flexBasis: 0 }}
            />
          ))}
        </div>
      )}
      {/* The sums sit at the foot of the tile, however tall the tile beside it makes it. */}
      <div className="flex-1" />
      <TileRows>
        <PanelLine
          label={label('Money in', loss ? 'bg-foreground/25' : undefined)}
          value={cedis(totals.moneyIn)}
          to={links.orders({ method: 'CASH,LINK' })}
        />
        {totals.platformOwed > 0 && (
          <PanelLine
            label={label('Owed by Bolt and Chowdeck, after commission')}
            value={signed('+', platform)}
            to={links.orders({ method: 'PLATFORM' })}
          />
        )}
        <PanelLine
          label={label('Purchases', loss ? undefined : 'bg-foreground/35')}
          value={signed('−', totals.purchases)}
          to={links.expenses({ kind: 'purchase' })}
        />
        <PanelLine
          label={label('Other expenses', loss ? undefined : 'bg-foreground/15')}
          value={signed('−', totals.otherExpenses)}
          to={links.expenses({ kind: 'other' })}
        />
      </TileRows>
    </Tile>
  );
}

/** How many best sellers the tile names; the rest are summed in one line (28 Nov, user request). */
const TOP_SELLERS = 3;

/**
 * The few items that sold most, each with its share of item sales as a bar (the bar's length is
 * that share, so three bars side by side say how much the top items carry), and everything else
 * summed underneath. The API sends every item, most sales first.
 */
function BestSellers({
  items,
  itemLink,
}: {
  items: Period['byItem'];
  itemLink: (name: string) => string;
}) {
  const total = items.reduce((sum, item) => sum + item.sales, 0);
  const top = items.slice(0, TOP_SELLERS);
  const rest = items.slice(TOP_SELLERS);
  const restSales = rest.reduce((sum, item) => sum + item.sales, 0);
  // A whole percentage for words and the bar's length; the amounts stay pesewas.
  const share = (sales: number) => (total > 0 ? Math.round((sales / total) * 100) : 0);

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ol aria-label="Best sellers by sales" className="-mx-2 flex flex-col gap-1">
        {top.map((item, index) => (
          <li key={item.name}>
            <Link
              to={itemLink(item.name)}
              className="flex flex-col gap-2 rounded-(--radius-control) px-2 py-2.5 transition-colors hover:bg-muted/60"
            >
              <span className="flex items-center justify-between gap-4">
                <span className="flex min-w-0 items-baseline gap-3">
                  <span className="w-3 shrink-0 text-xs text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{item.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {item.quantity} sold, {share(item.sales)}% of sales
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-sm">{cedis(item.sales)}</span>
                  <ChevronRight
                    size={14}
                    strokeWidth={1.75}
                    className="text-muted-foreground"
                    aria-hidden
                  />
                </span>
              </span>
              <span className="ml-6 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span
                  className="block h-full rounded-full bg-chart-1"
                  // At least a sliver, so a small seller still shows.
                  style={{ width: `${Math.max(2, share(item.sales))}%` }}
                />
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <p className="mt-auto flex items-center justify-between gap-4 border-t pt-3 text-sm text-muted-foreground">
          <span>
            {rest.length === 1 ? '1 other item' : `${rest.length} other items`}, {share(restSales)}%
            of sales
          </span>
          <span className="font-mono">{cedis(restSales)}</span>
        </p>
      )}
    </div>
  );
}

const MARGIN_TONES = { green: 'success', amber: 'warning', red: 'danger' } as const;

function MarginBadge({ margin }: { margin: number }) {
  return (
    <Badge tone={MARGIN_TONES[marginTone(margin)]} size="sm">
      {margin}% margin
    </Badge>
  );
}

/**
 * What each dish kept the owner over these days (30 Nov, user request: cost per dish, so owners
 * see their margin). Each order line keeps the dish's cost from when it was sold, and each
 * extra's, so a cost changed today doesn't rewrite last week. Extras count where they had a cost
 * (1 Dec, user request); one without a cost is left out of both the price and the cost, so it
 * doesn't flatter the margin. The dishes that kept the most come first; dishes sold with no cost are named underneath, with the way to add one.
 */
function DishMargins({
  items,
  itemLink,
}: {
  items: Period['byItem'];
  itemLink: (name: string) => string;
}) {
  const me = useMe();
  const setsMenu = me.capabilities.includes('catalog.manage');
  const costed = items
    .filter((item) => item.costedQuantity > 0)
    .map((item) => ({ ...item, kept: item.costedSales - item.cost }))
    .sort((a, b) => b.kept - a.kept);
  const uncosted = items.filter((item) => item.costedQuantity === 0);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Percent size={24} strokeWidth={1.75} />}
        title="No sales on these days"
        description="What each dish keeps you shows here once orders come in."
      />
    );
  }
  if (costed.length === 0) {
    return (
      <EmptyState
        icon={<Percent size={24} strokeWidth={1.75} />}
        title="Add what each dish costs to make"
        description="Put a cost on each dish in Menu, and every sale from then on shows what it kept you."
        action={
          setsMenu ? (
            <Link
              to="/menu"
              className="text-sm font-medium text-foreground underline underline-offset-4"
            >
              Go to Menu
            </Link>
          ) : undefined
        }
      />
    );
  }

  const priced = costed.reduce((sum, item) => sum + item.costedSales, 0);
  const cost = costed.reduce((sum, item) => sum + item.cost, 0);
  const overall = marginOf(priced, cost);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Dishes sold for</span>
          <span className="font-mono text-base">{cedis(priced)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Cost to make</span>
          <span className="font-mono text-base">{cedis(cost)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Kept</span>
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn('font-mono text-base', priced < cost && 'text-danger')}>
              {cedis(priced - cost)}
            </span>
            {overall !== null && <MarginBadge margin={overall} />}
          </span>
        </div>
      </div>

      <ol aria-label="Dishes by what they kept you" className="-mx-2 flex flex-col">
        {costed.map((item) => {
          const margin = marginOf(item.costedSales, item.cost);
          return (
            <li key={item.name}>
              <Link
                to={itemLink(item.name)}
                className="flex items-center justify-between gap-4 rounded-(--radius-control) px-2 py-2.5 transition-colors hover:bg-muted/60"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{item.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {item.costedQuantity < item.quantity
                      ? `${item.costedQuantity} of ${item.quantity} sold had a cost`
                      : `${item.quantity} sold`}
                    , cost {cedis(item.cost)} of {cedis(item.costedSales)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {margin !== null && <MarginBadge margin={margin} />}
                  <span
                    className={cn(
                      'w-20 text-right font-mono text-sm sm:w-24',
                      item.kept < 0 && 'text-danger',
                    )}
                  >
                    {cedis(item.kept)}
                  </span>
                  <ChevronRight
                    size={14}
                    strokeWidth={1.75}
                    className="text-muted-foreground"
                    aria-hidden
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <p className="border-t pt-3 text-xs text-muted-foreground">
        At what each dish and extra cost when it was sold. Extras with no cost are left out.
        {uncosted.length > 0 && (
          <>
            {' '}
            No cost yet for {uncosted.map((item) => item.name).join(', ')}.
            {setsMenu && (
              <>
                {' '}
                <Link
                  to="/menu"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Add costs on Menu
                </Link>
              </>
            )}
          </>
        )}
      </p>
    </div>
  );
}

function DrawerSummary({ closes, to }: { closes: Period['drawerCloses']; to: string }) {
  let short = 0;
  let shortAmount = 0;
  let over = 0;
  let overAmount = 0;
  let exact = 0;
  for (const close of closes) {
    const result = drawerResult(close.variance ?? 0);
    if (result === 'SHORT') {
      short++;
      shortAmount -= close.variance ?? 0;
    } else if (result === 'OVER') {
      over++;
      overAmount += close.variance ?? 0;
    } else exact++;
  }
  const closeWords = (count: number) => (count === 1 ? '1 close' : `${count} closes`);
  return (
    <TileRows>
      <PanelLine
        label="Short"
        note={short ? closeWords(short) : 'Nothing missing'}
        value={cedis(shortAmount)}
        tone={short > 0 && 'text-danger'}
        to={to}
      />
      <PanelLine
        label="Over"
        note={over ? closeWords(over) : 'Nothing extra'}
        value={cedis(overAmount)}
        tone={over > 0 && 'text-warning'}
        to={to}
      />
      <PanelLine
        label="Exact"
        note={`Within ${cedis(DRAWER_TOLERANCE)} either way`}
        value={`${exact} of ${closes.length}`}
        to={to}
      />
    </TileRows>
  );
}

/** One of the four figures across the top, with its trend over the report's days. */
function FigureTile({
  title,
  amount,
  note,
  to,
  trend,
  change,
  tone,
}: {
  title: string;
  amount: number;
  note: string;
  to?: string;
  trend: { data: number[]; labels: string[] } | null;
  /** The same figure for the period before, once it's loaded. */
  change: { before: number; words: string; upIsGood?: boolean } | null;
  tone?: 'success' | 'danger';
}) {
  return (
    <Tile title={title} {...(to ? { to } : {})}>
      <Cedis amount={amount} />
      <span className="text-xs text-muted-foreground">{note}</span>
      {change && (
        <Change
          now={amount}
          before={change.before}
          against={change.words}
          {...(change.upIsGood === false ? { upIsGood: false } : {})}
        />
      )}
      {trend && (
        <div className="mt-auto">
          <Sparkline
            label="Each day"
            data={trend.data}
            labels={trend.labels}
            formatValue={cedis}
            width={200}
            height={52}
            {...(tone ? { tone } : {})}
          />
        </div>
      )}
    </Tile>
  );
}
