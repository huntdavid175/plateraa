import type { Capability } from '@brixx/shared';
import {
  Bike,
  BookOpenText,
  ChartColumn,
  Coins,
  Ellipsis,
  House,
  Package,
  ReceiptText,
  Settings,
  Store,
  Undo2,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useMatch,
  useNavigate,
  useOutletContext,
} from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { BottomSheet } from '@/components/arc/bottom-sheet/bottom-sheet';
import { Button } from '@/components/arc/button/button';
import { motionTokens } from '@/components/arc/lib/motion-tokens';
import { UserMenu, type UserMenuItem } from '@/components/arc/user-menu/user-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { ApiError } from '../lib/api';
import { fetchRefundsOwed } from '../lib/orders';
import { alertTone } from '../lib/tablet-alerts';
import { fetchTablets } from '../lib/team';
import { signOutAndForget, useBusinesses, useContextQuery, type Me } from '../lib/query';
import { session, useSession } from '../lib/session';
import { setTheme, useThemeChoice } from '../lib/theme';
import { ROLE_WORDS, VENDOR_TYPE_WORDS } from '../lib/words';
import { ScreenLoading } from '@/components/app/loading';
import { Centered } from '../ui/Page';

interface NavItem {
  to: string;
  label: string;
  /** A shorter label for the phone's bottom bar, where five share the width. */
  short?: string;
  Icon: LucideIcon;
  /** Hidden from people without this permission (the server refuses them anyway). */
  needs?: Capability;
  /** For a page that can need someone: its count in words, for screen readers. */
  countWords?: (count: number) => string;
}

interface NavGroup {
  /** What the pages in it are about, named above them (user request, 24 Oct). */
  label: string;
  items: NavItem[];
}

/** The sidebar, in named groups: the day, selling, the food, the money, the business. */
const NAV: NavGroup[] = [
  { label: 'Overview', items: [{ to: '/', label: 'Home', Icon: House }] },
  {
    label: 'Sales',
    items: [
      { to: '/orders', label: 'Orders', Icon: ReceiptText },
      { to: '/customers', label: 'Customers', Icon: Users },
      {
        to: '/store',
        label: 'Online store',
        short: 'Store',
        Icon: Store,
        needs: 'storefront.manage',
      },
      {
        to: '/delivery-apps',
        label: 'Delivery apps',
        short: 'Apps',
        Icon: Bike,
        needs: 'catalog.manage',
      },
    ],
  },
  {
    label: 'Menu & stock',
    items: [
      { to: '/menu', label: 'Menu', Icon: BookOpenText, needs: 'catalog.manage' },
      { to: '/stock', label: 'Stock', Icon: Package, needs: 'catalog.manage' },
    ],
  },
  {
    label: 'Money',
    items: [
      { to: '/expenses', label: 'Expenses', Icon: Wallet, needs: 'expenses.manage' },
      {
        to: '/refunds',
        label: 'Refunds',
        Icon: Undo2,
        needs: 'refunds.record',
        countWords: (count) => (count === 1 ? '1 refund owed' : `${count} refunds owed`),
      },
      { to: '/cash', label: 'Cash', Icon: Coins, needs: 'reports.revenue.view' },
      { to: '/reports', label: 'Reports', Icon: ChartColumn, needs: 'reports.revenue.view' },
    ],
  },
  {
    label: 'Business',
    items: [
      {
        to: '/staff',
        label: 'Staff',
        Icon: UserCog,
        needs: 'staff.manage',
        countWords: (count) =>
          count === 1 ? '1 tablet needs a look' : `${count} tablets need a look`,
      },
      { to: '/settings', label: 'Settings', Icon: Settings },
    ],
  },
];

/**
 * The phone's bottom bar holds four places and More; the rest open from More, under the same
 * group names. These four come first when the person may open them, as before the groups moved.
 */
const BOTTOM_BAR = ['/', '/orders', '/customers', '/menu'];
const BOTTOM_BAR_SIZE = 4;

const ICON = { size: 18, strokeWidth: 1.75, 'aria-hidden': true } as const;

/**
 * How many things wait on a page: red when someone's needed (money owed, a tablet stuck), amber
 * when it's probably only the connection and may sort itself out.
 */
interface NavCount {
  count: number;
  urgent: boolean;
}
/** The counts by page address. */
type NavCounts = Record<string, NavCount>;
const NOTHING: NavCount = { count: 0, urgent: false };

/**
 * Refunds owed, for the red count on Refunds, and tablets with a warning, for the one on Staff.
 * The same queries as Home's and those pages', so recording a refund or signing a tablet out
 * updates the count at once; checked every minute, as a tablet can cancel a paid order or go
 * quiet at any time.
 */
function useNavCounts(me: Me): NavCounts {
  const { tenantId } = useSession();
  const owed = useQuery({
    queryKey: ['refunds-owed', tenantId],
    queryFn: fetchRefundsOwed,
    enabled: me.capabilities.includes('refunds.record'),
    refetchInterval: 60_000,
  });
  const tablets = useQuery({
    queryKey: ['tablets', tenantId],
    queryFn: fetchTablets,
    enabled: me.capabilities.includes('devices.manage'),
    refetchInterval: 60_000,
  });
  const warned = (tablets.data ?? []).filter((tablet) => tablet.alerts.length > 0);
  return {
    // Money owed back to a customer is always someone's job.
    '/refunds': { count: owed.data?.length ?? 0, urgent: true },
    // Red once any tablet needs someone (stuck, or changes refused); amber for the connection.
    '/staff': {
      count: warned.length,
      urgent: warned.some((tablet) => tablet.alerts.some((alert) => alertTone(alert) === 'red')),
    },
  };
}

/** Red for urgent, amber otherwise. */
const countColour = ({ urgent }: NavCount) =>
  urgent
    ? 'bg-alert-count text-alert-count-foreground'
    : 'bg-alert-count-warning text-alert-count-warning-foreground';

/** The count itself: 1 to 99, then 99+. Its words are said by the link, not by it. */
function CountBadge({ count, className }: { count: NavCount; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-xs leading-none font-medium tabular-nums',
        countColour(count),
        className,
      )}
    >
      {count.count > 99 ? '99+' : count.count}
    </span>
  );
}

/** What a screen reader hears after the page's name, when something waits on it. */
function CountWords({ item, count }: { item: NavItem; count: NavCount }) {
  if (!count.count || !item.countWords) return null;
  return <span className="sr-only">, {item.countWords(count.count)}</span>;
}

/** The signed-in person, for any screen inside the shell. */
export function useMe(): Me {
  return useOutletContext<Me>();
}

export function Shell() {
  const { token, tenantId } = useSession();
  const context = useContextQuery();

  if (!token) return <Navigate to="/sign-in" replace />;
  if (!tenantId) return <Navigate to="/businesses" replace />;

  if (context.isPending) {
    return <ScreenLoading />;
  }

  if (context.isError) {
    const refused = context.error instanceof ApiError && context.error.status === 403;
    return (
      <Centered title={refused ? 'No access to this business' : 'Couldn’t load the dashboard'}>
        <div className="flex flex-col gap-3">
          <Alert
            tone="danger"
            title={refused ? 'This login can’t open it' : 'Something went wrong'}
          >
            {context.error.message}
          </Alert>
          {!refused && (
            <Button size="lg" className="w-full" onClick={() => context.refetch()}>
              Try again
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() => session.chooseBusiness(null)}
          >
            Choose another business
          </Button>
        </div>
      </Centered>
    );
  }

  const me = context.data;

  return (
    <ShellFrame me={me}>
      <Outlet context={me} />
    </ShellFrame>
  );
}

/** The signed-in frame around a screen: sidebar, phone header and bottom bar. */
export function ShellFrame({ me, children }: { me: Me; children: ReactNode }) {
  const groups = NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.needs || me.capabilities.includes(item.needs)),
  })).filter((group) => group.items.length > 0);
  const flat = groups.flatMap((group) => group.items);
  const bar = [
    ...flat.filter((item) => BOTTOM_BAR.includes(item.to)),
    ...flat.filter((item) => !BOTTOM_BAR.includes(item.to)),
  ].slice(0, BOTTOM_BAR_SIZE);
  const more = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !bar.includes(item)) }))
    .filter((group) => group.items.length > 0);
  const counts = useNavCounts(me);
  return (
    // The sidebar remembers being folded (shadcn keeps it in a cookie).
    <SidebarProvider defaultOpen={!document.cookie.includes('sidebar_state=false')}>
      <AppSidebar me={me} groups={groups} counts={counts} />
      <SidebarInset className="min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <PhoneHeader me={me} />
        {children}
      </SidebarInset>
      <BottomBar bar={bar} more={more} counts={counts} />
    </SidebarProvider>
  );
}

/**
 * Laptops and tablets: the business at the top, the pages in named groups, the account at the
 * foot. Folded to icons, the names give way to a hairline between groups.
 */
function AppSidebar({ me, groups, counts }: { me: Me; groups: NavGroup[]; counts: NavCounts }) {
  return (
    // Dark in light mode too (user request, 1 Dec): `.sidebar-ink` in theme.css. The text colour is
    // set again here, as the wrapper shadcn puts around this sets it outside the dark tokens.
    <Sidebar collapsible="icon" className="sidebar-ink text-sidebar-foreground">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip={me.businessName}>
              <Link to="/">
                <img src="/logo.png" alt="" className="size-8 shrink-0 rounded-lg" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{me.businessName}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {VENDOR_TYPE_WORDS[me.vendorType]}
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group, index) => (
          <div key={group.label} className="contents">
            {index > 0 && (
              <SidebarSeparator className="mx-0 hidden group-data-[collapsible=icon]:block" />
            )}
            <SidebarGroup>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarNavItem key={item.to} item={item} count={counts[item.to] ?? NOTHING} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </div>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <Account me={me} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function SidebarNavItem({ item, count }: { item: NavItem; count: NavCount }) {
  const { to, label, Icon } = item;
  // Orders stays lit on an order's own page; Home only on itself.
  const active = useMatch({ path: to, end: to === '/' }) !== null;
  const reduce = useReducedMotion();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        tooltip={count.count ? `${label} (${count.count})` : label}
        // Arc's own selected row: a quiet grey fill in ink, not orange, that glides to the page
        // just opened.
        className="relative isolate data-active:bg-transparent data-active:text-sidebar-accent-foreground"
      >
        <Link to={to}>
          {active && (
            <motion.span
              layoutId="sidebar-selected"
              className="absolute inset-0 -z-10 rounded-md bg-sidebar-accent"
              transition={reduce ? { duration: 0 } : motionTokens.spring.morph}
              aria-hidden="true"
            />
          )}
          <Icon {...ICON} />
          <span>{label}</span>
          <CountWords item={item} count={count} />
          {count.count > 0 && (
            <>
              <CountBadge count={count} className="ml-auto group-data-[collapsible=icon]:hidden" />
              {/* Folded to icons, a dot on the icon's corner stands in for the number. */}
              <span
                aria-hidden
                className={cn(
                  'absolute top-1 right-1 hidden size-2 rounded-full group-data-[collapsible=icon]:block',
                  countColour(count),
                )}
              />
            </>
          )}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** The person signed in: light or dark, switching business, signing out. */
function Account({ me, compact }: { me: Me; compact?: boolean }) {
  const navigate = useNavigate();
  const theme = useThemeChoice();
  const businesses = useBusinesses();
  const sidebar = useSidebar();
  const items: UserMenuItem[] =
    (businesses.data?.length ?? 0) > 1
      ? [{ label: 'Switch business', onSelect: () => navigate('/businesses') }]
      : [];
  return (
    <UserMenu
      user={{ name: me.displayName, email: ROLE_WORDS[me.role] }}
      items={items}
      theme={theme}
      onThemeChange={setTheme}
      onSignOut={signOutAndForget}
      showName={!compact && sidebar.state === 'expanded'}
      align={compact ? 'end' : 'start'}
    />
  );
}

/** Phones: the business, and the account behind its avatar. */
function PhoneHeader({ me }: { me: Me }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-surface px-4 md:hidden">
      <Link to="/" className="flex min-w-0 items-center gap-2.5">
        <img src="/logo.png" alt="" className="size-7 shrink-0 rounded-md" />
        <span className="truncate text-sm font-medium">{me.businessName}</span>
      </Link>
      <Account me={me} compact />
    </header>
  );
}

/** Phones: four places at the bottom, and More for the rest. */
function BottomBar({ bar, more, counts }: { bar: NavItem[]; more: NavGroup[]; counts: NavCounts }) {
  const [open, setOpen] = useState(false);
  // Something waiting on a page inside More shows on More itself, so it isn't missed.
  const inMore = more.flatMap((group) => group.items).map((item) => counts[item.to] ?? NOTHING);
  const moreCount: NavCount = {
    count: inMore.reduce((sum, { count }) => sum + count, 0),
    urgent: inMore.some(({ count, urgent }) => count > 0 && urgent),
  };
  const tab = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs';
  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {bar.map((item) => {
        const { to, label, short, Icon } = item;
        const count = counts[to] ?? NOTHING;
        return (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(tab, isActive ? 'font-medium text-foreground' : 'text-muted-foreground')
            }
          >
            <BarIcon count={count}>
              <Icon {...ICON} size={20} />
            </BarIcon>
            {short ?? label}
            <CountWords item={item} count={count} />
          </NavLink>
        );
      })}
      {more.length > 0 && (
        <BottomSheet
          open={open}
          onOpenChange={setOpen}
          title="More"
          detents={[0.6]}
          trigger={
            <button type="button" className={cn(tab, 'text-muted-foreground')}>
              <BarIcon count={moreCount}>
                <Ellipsis {...ICON} size={20} />
              </BarIcon>
              More
              {moreCount.count > 0 && (
                <span className="sr-only">, {moreCount.count} need a look</span>
              )}
            </button>
          }
        >
          <div className="flex flex-col gap-4">
            {more.map((group) => (
              <section key={group.label} aria-labelledby={`more-${group.label}`}>
                <h3
                  id={`more-${group.label}`}
                  className="px-3 pb-1 text-xs font-medium text-muted-foreground"
                >
                  {group.label}
                </h3>
                <ul className="flex flex-col">
                  {group.items.map((item) => {
                    const { to, label, Icon } = item;
                    const count = counts[to] ?? NOTHING;
                    return (
                      <li key={to}>
                        <NavLink
                          to={to}
                          onClick={() => setOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              'flex min-h-12 items-center gap-3 rounded-lg px-3 text-base',
                              isActive ? 'bg-surface-muted font-medium' : '',
                            )
                          }
                        >
                          <Icon {...ICON} size={20} />
                          {label}
                          <CountWords item={item} count={count} />
                          {count.count > 0 && <CountBadge count={count} className="ml-auto" />}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </BottomSheet>
      )}
    </nav>
  );
}

/** A bottom-bar icon, with the count on its top-right corner when something waits. */
function BarIcon({ count, children }: { count: NavCount; children: ReactNode }) {
  return (
    <span className="relative">
      {children}
      {count.count > 0 && <CountBadge count={count} className="absolute -top-2 -right-3" />}
    </span>
  );
}
