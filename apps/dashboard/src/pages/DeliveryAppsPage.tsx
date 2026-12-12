import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { APP_INFO, fetchDeliveryApps, type DeliveryApp } from '../lib/delivery-apps';
import { cedis, shortDate } from '../lib/money';
import { useSession } from '../lib/session';
import { useMe } from '../shell/Shell';
import { Page } from '../ui/Page';

/**
 * Delivery apps (12 Dec, user request): Bolt Food, Chowdeck, Menufinder and Ryno as one ledger,
 * a row each with where it stands and its last 7 days. Each row opens the app's own page, where
 * the owner connects it and anyone who sets up the menu sets its prices.
 */
export function DeliveryAppsPage() {
  const { tenantId } = useSession();
  const apps = useQuery({ queryKey: ['delivery-apps', tenantId], queryFn: fetchDeliveryApps });
  const seesSales = useMe().capabilities.includes('reports.revenue.view');

  return (
    <Page
      title="Delivery apps"
      subtitle="Orders from Bolt Food, Chowdeck and other apps, straight to your tablet."
    >
      {apps.isError && (
        <Alert tone="danger" title="Couldn’t load your delivery apps">
          {apps.error.message}
        </Alert>
      )}
      {!apps.isError && (
        <div className="flex flex-col gap-4">
          <section
            aria-label="Your delivery apps"
            className="overflow-hidden rounded-(--radius-surface) border bg-card"
          >
            <div
              aria-hidden
              className={cn(
                'hidden gap-6 border-b px-5 py-2.5 text-xs text-muted-foreground md:grid',
                seesSales
                  ? 'md:grid-cols-[1fr_6rem_8rem_8rem_1rem]'
                  : 'md:grid-cols-[1fr_6rem_8rem_1rem]',
              )}
            >
              <span>App</span>
              <span className="text-right">Orders, 7 days</span>
              {seesSales && <span className="text-right">Sales, 7 days</span>}
              <span className="text-right">Prices</span>
              <span />
            </div>
            <ul className="flex flex-col divide-y">
              {apps.data
                ? apps.data.apps.map((app) => (
                    <AppRow key={app.platform} app={app} seesSales={seesSales} />
                  ))
                : [0, 1, 2, 3].map((n) => (
                    <li key={n} className="flex items-center gap-4 px-5 py-4">
                      <Skeleton className="size-12 rounded-(--radius-control)" />
                      <div className="flex flex-col gap-2">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-3 w-44" />
                      </div>
                    </li>
                  ))}
            </ul>
          </section>
          <p className="max-w-prose text-sm text-muted-foreground">
            Brixx links each app to your store for you, so you never handle its keys. Its orders
            land on the tablet, where the counter accepts or declines them.
          </p>
        </div>
      )}
    </Page>
  );
}

function AppRow({ app, seesSales }: { app: DeliveryApp; seesSales: boolean }) {
  const info = APP_INFO[app.platform];
  const quiet = app.status !== 'CONNECTED';
  // Nothing has come from it yet: dashes, not a row of zeros.
  const never = quiet && app.week.orders === 0;
  return (
    <li>
      <Link
        to={`/delivery-apps/${info.slug}`}
        className={cn(
          'group grid grid-cols-[1fr_1rem] items-center gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none',
          seesSales
            ? 'md:grid-cols-[1fr_6rem_8rem_8rem_1rem]'
            : 'md:grid-cols-[1fr_6rem_8rem_1rem]',
        )}
      >
        <span className="flex min-w-0 items-center gap-4">
          <AppLogo platform={app.platform} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium">{info.name}</span>
            <AppStatus app={app} />
          </span>
        </span>
        <Figure label="Orders, 7 days" quiet={quiet}>
          {never ? '—' : app.week.orders}
        </Figure>
        {seesSales && (
          <Figure label="Sales, 7 days" quiet={quiet}>
            {never ? '—' : cedis(app.week.sales ?? 0)}
          </Figure>
        )}
        <Figure label="Prices" quiet={!app.priced.set}>
          {app.priced.set ? `${app.priced.set} of ${app.priced.of} set` : 'Menu prices'}
        </Figure>
        <ChevronRight
          size={16}
          strokeWidth={1.75}
          aria-hidden
          className="text-muted-foreground transition-transform group-hover:translate-x-0.5 max-md:col-start-2 max-md:row-start-1"
        />
      </Link>
    </li>
  );
}

/** A figure in its column on a laptop; on a phone the columns fold away. */
function Figure({
  label,
  quiet,
  children,
}: {
  label: string;
  quiet: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'hidden text-right font-mono text-sm md:block',
        quiet && 'text-muted-foreground',
      )}
    >
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}

/** The app's own logo, on a hairline so a white one still has an edge. */
export function AppLogo({
  platform,
  size = 'md',
}: {
  platform: DeliveryApp['platform'];
  size?: 'md' | 'lg';
}) {
  return (
    <img
      src={APP_INFO[platform].logo}
      alt=""
      className={cn(
        'shrink-0 rounded-(--radius-control) object-cover ring-1 ring-border',
        size === 'md' ? 'size-12' : 'size-14',
      )}
    />
  );
}

/** Where the app stands, as a dot and a few words. */
export function AppStatus({ app }: { app: DeliveryApp }) {
  if (app.status === 'CONNECTED') {
    return (
      <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-success" />
        <span className="truncate">
          <span className="text-foreground">Connected</span>
          {app.storeRef && ` · ${app.storeRef}`}
        </span>
      </span>
    );
  }
  if (app.status === 'REQUESTED') {
    return (
      <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warning" />
        <span className="truncate">
          <span className="text-foreground">Brixx is connecting it</span>
          {app.requestedAt && ` · asked ${shortDate(app.requestedAt.slice(0, 10))}`}
        </span>
      </span>
    );
  }
  return <span className="text-sm text-muted-foreground">Not connected</span>;
}
