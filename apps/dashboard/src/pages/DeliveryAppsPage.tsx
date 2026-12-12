import { useQuery } from '@tanstack/react-query';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Badge } from '@/components/arc/badge/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { APP_INFO, fetchDeliveryApps, quietDays, type DeliveryApp } from '../lib/delivery-apps';
import { ago, shortDate } from '../lib/money';
import { useSession } from '../lib/session';
import { Page } from '../ui/Page';

/**
 * Delivery apps (12 Dec, user request): Bolt Food, Chowdeck, Menufinder and Ryno as one list, a
 * row each with where it stands. It's a status page, not analytics (user decision, 12 Dec): a
 * connected app shows its orders over the last 7 days and its last one, and a warning once it's
 * been quiet for days; its sales are in Reports. Each row opens the app's own page, where the
 * owner connects it and anyone who sets up the menu sets its prices.
 */
export function DeliveryAppsPage() {
  const { tenantId } = useSession();
  const apps = useQuery({ queryKey: ['delivery-apps', tenantId], queryFn: fetchDeliveryApps });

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
          <ul
            aria-label="Your delivery apps"
            className="flex flex-col divide-y overflow-hidden rounded-(--radius-surface) border bg-card"
          >
            {apps.data
              ? apps.data.apps.map((app) => <AppRow key={app.platform} app={app} />)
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
          <p className="max-w-prose text-sm text-muted-foreground">
            Brixx links each app to your store for you, so you never handle its keys. Its orders
            land on the tablet, where the counter accepts or declines them. What each app sells is
            in Reports.
          </p>
        </div>
      )}
    </Page>
  );
}

function AppRow({ app }: { app: DeliveryApp }) {
  const info = APP_INFO[app.platform];
  return (
    <li>
      <Link
        to={`/delivery-apps/${info.slug}`}
        className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
      >
        <AppLogo platform={app.platform} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-medium">{info.name}</span>
          <AppStatus app={app} />
          <AppActivity app={app} />
        </span>
        <span
          className={cn(
            'hidden shrink-0 text-sm md:block',
            app.priced.set ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {app.priced.set ? `${app.priced.set} of ${app.priced.of} prices set` : 'Menu prices'}
        </span>
        <ChevronRight
          size={16}
          strokeWidth={1.75}
          aria-hidden
          className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    </li>
  );
}

/**
 * A connected app's last 7 days in a line, or a warning once nothing has come from it for days
 * (its link may be broken, or the store paused on the app). Nothing for an app not connected.
 */
export function AppActivity({ app }: { app: DeliveryApp }) {
  if (app.status !== 'CONNECTED') return null;
  const quiet = quietDays(app);
  const { name } = APP_INFO[app.platform];
  if (quiet !== null) {
    return (
      <span className="flex items-start gap-1.5 text-sm text-warning">
        <TriangleAlert size={14} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
        <span>
          No orders for {quiet} days. Check your store is open on {name}.
        </span>
      </span>
    );
  }
  const orders = app.week.orders === 1 ? '1 order' : `${app.week.orders} orders`;
  return (
    <span className="text-sm text-muted-foreground">
      {app.lastOrderAt ? `${orders} in 7 days · last ${ago(app.lastOrderAt)}` : 'No orders yet'}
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

const STATUS = {
  CONNECTED: { tone: 'success', label: 'Connected' },
  REQUESTED: { tone: 'warning', label: 'Connecting' },
  NOT_CONNECTED: { tone: 'neutral', label: 'Not connected' },
} as const;

/** Where the app stands: Arc's badge, then the store it's linked to or the day it was asked for. */
export function AppStatus({ app, size = 'sm' }: { app: DeliveryApp; size?: 'sm' | 'md' }) {
  const { tone, label } = STATUS[app.status];
  const detail =
    app.status === 'CONNECTED'
      ? app.storeRef
      : app.status === 'REQUESTED' && app.requestedAt
        ? `Asked ${shortDate(app.requestedAt.slice(0, 10))}`
        : null;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Badge tone={tone} size={size}>
        {label}
      </Badge>
      {detail && <span className="truncate text-sm text-muted-foreground">{detail}</span>}
    </span>
  );
}
