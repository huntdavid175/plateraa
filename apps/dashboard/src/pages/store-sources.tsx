import { STORE_SOURCE_NAMES, type StoreSource } from '@brixx/shared';
import { useQuery } from '@tanstack/react-query';
import { Globe, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { Tile } from '@/components/app/bento';
import { Skeleton } from '@/components/ui/skeleton';
import { cedis, longDate } from '../lib/money';
import { fetchStoreReport, type StoreReport } from '../lib/reports';
import { useSession } from '../lib/session';

/** What a source means, where the name alone doesn't say. */
const SOURCE_NOTES: Partial<Record<StoreSource, string>> = {
  direct: 'Typed in, or opened from an app that doesn’t say',
  other: 'Other websites and tagged links',
  qr: 'Your QR code',
};

/** A count with its thousands marked: 1,039. */
const count = (n: number) => n.toLocaleString('en-GB');
const visitWords = (n: number) => (n === 1 ? '1 visit' : `${count(n)} visits`);
const orderWords = (n: number) => (n === 1 ? '1 order' : `${count(n)} orders`);

/** A whole percentage of `part` in `whole`, for words; never money. */
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/**
 * The online store on Reports (28 Nov, user request: "this kind of analytics"): where visitors
 * came from and which places brought sales, over the report's days. Two tiles in the report's
 * bento. Visits are counted by the store's page; a sale belongs to the visit it was placed in.
 */
export function StoreSourceTiles({
  from,
  to,
  ordersLink,
}: {
  from: string;
  to: string;
  /** The online orders behind the sales figure. */
  ordersLink: string;
}) {
  const { tenantId } = useSession();
  const report = useQuery({
    queryKey: ['store-report', tenantId, from, to],
    queryFn: () => fetchStoreReport(from, to),
  });

  if (report.isPending) {
    return (
      <>
        <Skeleton className="col-span-2 h-64 rounded-(--radius-surface)" />
        <Skeleton className="col-span-2 h-64 rounded-(--radius-surface)" />
      </>
    );
  }
  // The rest of the report stands without these; a failure says so in place.
  if (report.isError) {
    return (
      <Tile title="Online store" className="col-span-2 lg:col-span-4">
        <p className="text-sm text-muted-foreground">
          Couldn’t load where visitors came from. {report.error.message}
        </p>
      </Tile>
    );
  }
  return <Tiles report={report.data} ordersLink={ordersLink} />;
}

function Tiles({ report, ordersLink }: { report: StoreReport; ordersLink: string }) {
  const visited = report.bySource.filter((row) => row.visits > 0);
  const sold = report.bySource.filter((row) => row.orders > 0).sort((a, b) => b.sales - a.sales);
  const mostVisits = Math.max(0, ...visited.map((row) => row.visits));
  const mostSales = Math.max(report.untracked.sales, ...sold.map((row) => row.sales));
  // Counting began on a day inside the report (or hasn't yet): the days before it show nothing.
  const startedLate = report.countingSince === null || report.countingSince > report.from;

  return (
    <>
      <Tile
        title="Where store visitors came from"
        to="/store"
        toLabel="Open the Online store page"
        className="col-span-2"
      >
        {visited.length === 0 ? (
          <EmptyState
            icon={<Globe size={24} strokeWidth={1.75} />}
            title="No visits on these days"
            description="Visits to your online store show here, by where they came from. Share your store’s links from the Online store page."
          />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <span className="font-heading text-3xl leading-none font-medium tracking-[-0.03em] tabular-nums">
                {count(report.visits)}
              </span>
              <span className="text-xs text-muted-foreground">
                {visitWords(report.visits)}, {percent(report.orderedVisits, report.visits)}% placed
                an order
              </span>
            </div>
            <Bars
              label="Visits by where they came from"
              rows={visited.map((row) => ({
                key: row.source,
                name: STORE_SOURCE_NAMES[row.source],
                note:
                  row.orderedVisits > 0
                    ? `${row.orderedVisits} ordered (${percent(row.orderedVisits, row.visits)}%)`
                    : (SOURCE_NOTES[row.source] ?? 'No orders yet'),
                value: count(row.visits),
                share: row.visits / mostVisits,
              }))}
            />
          </>
        )}
        <Footnote startedLate={startedLate} since={report.countingSince} />
      </Tile>

      <Tile
        title="Online sales by where they came from"
        to={ordersLink}
        toLabel="Open the online orders"
        className="col-span-2"
      >
        {report.orders === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={24} strokeWidth={1.75} />}
            title="No online sales on these days"
            description="Each online sale shows here under the place its customer came from."
          />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <span className="font-heading text-3xl leading-none font-medium tracking-[-0.03em] tabular-nums">
                {cedis(report.sales)}
              </span>
              <span className="text-xs text-muted-foreground">
                {orderWords(report.orders)} online
              </span>
            </div>
            <Bars
              label="Online sales by where they came from"
              rows={[
                ...sold.map((row) => ({
                  key: row.source,
                  name: STORE_SOURCE_NAMES[row.source],
                  note: orderWords(row.orders),
                  value: cedis(row.sales),
                  share: row.sales / mostSales,
                })),
                ...(report.untracked.orders > 0
                  ? [
                      {
                        key: 'untracked',
                        name: 'Not known',
                        note: `${orderWords(report.untracked.orders)} from before visits were counted`,
                        value: cedis(report.untracked.sales),
                        share: report.untracked.sales / mostSales,
                        muted: true,
                      },
                    ]
                  : []),
              ]}
            />
          </>
        )}
      </Tile>
    </>
  );
}

/**
 * Rows of bars, longest first: each place's name and what it brought, with a bar against the
 * biggest. Read as a list, so a screen reader hears the names and figures, not the bars.
 */
function Bars({
  label,
  rows,
}: {
  label: string;
  rows: {
    key: string;
    name: string;
    note: string;
    value: string;
    /** Against the biggest row, 0 to 1. */
    share: number;
    muted?: boolean;
  }[];
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-3.5">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              {row.name}
              <span className="ml-2 text-xs text-muted-foreground">{row.note}</span>
            </span>
            <span className="shrink-0 font-mono">{row.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div
              className={
                row.muted
                  ? 'h-full rounded-full bg-muted-foreground/40'
                  : 'h-full rounded-full bg-chart-1'
              }
              // At least a sliver, so a small place still shows.
              style={{ width: `${Math.max(2, Math.round(row.share * 100))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** How to tell Direct apart, and when counting began if it's within these days. */
function Footnote({ startedLate, since }: { startedLate: boolean; since: string | null }) {
  return (
    <p className="mt-auto pt-1 text-xs text-muted-foreground">
      {startedLate &&
        (since
          ? `Visits are counted from ${longDate(since)}. `
          : 'Visits are counted from now on. ')}
      To see which posts bring customers, share the link for each place from the{' '}
      <Link
        to="/store"
        className="font-medium text-accent-strong underline-offset-2 hover:underline"
      >
        Online store page
      </Link>
      .
    </p>
  );
}
