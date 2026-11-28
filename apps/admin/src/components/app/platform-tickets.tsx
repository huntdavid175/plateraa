import { useEffect, useState } from 'react';
import { AnimatedCounter } from '@/components/arc/animated-counter/animated-counter';
import { Badge } from '@/components/arc/badge/badge';
import { cedis } from '@/lib/format';
import { cn as cx } from '@/lib/utils';

/**
 * Beside sign-in (28 Nov, user request, as on the dashboard's sign-in): a made-up moment across
 * Brixx. Orders arrive one at a time from different businesses, now and then a request to join
 * waits for approval, and "Orders across Brixx today" counts up. The businesses are invented. It's
 * an illustration, so it's hidden from screen readers, and with reduced motion it holds still on
 * the first three tickets.
 */

type Sample =
  | {
      kind: 'order';
      business: string;
      way: 'Dine-in' | 'Pickup' | 'Delivery';
      online: boolean;
      item: string;
      quantity: number;
      /** Pesewas. */
      total: number;
      paid: 'cash' | 'online';
    }
  | { kind: 'request'; business: string; place: string; sells: string };

const SAMPLES: readonly Sample[] = [
  {
    kind: 'order',
    business: 'Mama Esi’s Kitchen',
    way: 'Pickup',
    online: false,
    item: 'Jollof rice with chicken',
    quantity: 2,
    total: 9000,
    paid: 'cash',
  },
  {
    kind: 'order',
    business: 'Labone Grill House',
    way: 'Delivery',
    online: true,
    item: 'Banku and grilled tilapia',
    quantity: 1,
    total: 8500,
    paid: 'online',
  },
  { kind: 'request', business: 'Spintex Fufu Corner', place: 'Accra', sells: 'Fufu and soups' },
  {
    kind: 'order',
    business: 'Kaneshie Waakye Joint',
    way: 'Dine-in',
    online: false,
    item: 'Waakye with egg and wele',
    quantity: 3,
    total: 9000,
    paid: 'cash',
  },
  {
    kind: 'order',
    business: 'Mama Esi’s Kitchen',
    way: 'Delivery',
    online: true,
    item: 'Fried rice with sausage',
    quantity: 2,
    total: 9000,
    paid: 'online',
  },
  {
    kind: 'order',
    business: 'Adum Kelewele Stop',
    way: 'Pickup',
    online: true,
    item: 'Kelewele with groundnuts',
    quantity: 2,
    total: 3000,
    paid: 'online',
  },
  { kind: 'request', business: 'Tamale Rice Bowl', place: 'Tamale', sells: 'Rice dishes' },
  {
    kind: 'order',
    business: 'Labone Grill House',
    way: 'Dine-in',
    online: false,
    item: 'Red red with plantain',
    quantity: 1,
    total: 4000,
    paid: 'cash',
  },
];

interface Ticket {
  key: number;
  time: string;
  sample: Sample;
  /** An order's number at its own business. */
  number: string;
}

/** The most tickets kept (a tall screen); one more is kept underneath while it fades out. */
const SHOWN = 5;
/** Tickets brought in on opening, and held still for reduced motion. */
const OPENING = 3;
const HEIGHT = 112;
const GAP = 12;
const EVERY_MS = 3600;
/** The day so far, so the count doesn't start from nothing. */
const ORDERS_BEFORE = 312;

function clock(date: Date): string {
  return date
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(' ', ' ');
}

interface Moment {
  tickets: Ticket[];
  orders: number;
}

/** A fresh start: each call brings the next ticket and says what the panel shows after it. */
function startMoment(): () => Moment {
  const n = { sample: 0, counter: 41, online: 7, key: 0 };
  let tickets: Ticket[] = [];
  let orders = ORDERS_BEFORE;
  return () => {
    const sample = SAMPLES[n.sample % SAMPLES.length]!;
    n.sample += 1;
    let number = '';
    if (sample.kind === 'order') {
      number = sample.online ? `W${n.online++}` : `A${n.counter++}`;
      orders += 1;
    }
    const ticket: Ticket = { key: n.key++, time: clock(new Date()), sample, number };
    tickets = [ticket, ...tickets].slice(0, SHOWN + 1);
    return { tickets, orders };
  };
}

function useReducedMotion(): boolean {
  const [reduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  return reduced;
}

export function PlatformTickets({ className }: { className?: string }) {
  const still = useReducedMotion();
  const [moment, setMoment] = useState<Moment>(() => {
    if (!still) return { tickets: [], orders: ORDERS_BEFORE };
    const arrive = startMoment();
    let held = arrive();
    for (let i = 1; i < OPENING; i += 1) held = arrive();
    return held;
  });

  useEffect(() => {
    if (still) return;
    // Started afresh on every run, so React's double run in development doesn't count twice.
    const arrive = startMoment();
    const show = () => setMoment(arrive());
    // The first three come in quick succession, then one every few seconds.
    const opening = [200, 650, 1100].map((ms) => window.setTimeout(show, ms));
    const steady = window.setInterval(() => {
      if (!document.hidden) show();
    }, EVERY_MS);
    return () => {
      opening.forEach((id) => window.clearTimeout(id));
      window.clearInterval(steady);
    };
  }, [still]);

  return (
    <div className={cx('flex min-h-0 flex-col', className)} aria-hidden>
      {/* As many tickets as the screen has room for, fading out at the bottom. */}
      <div
        className="relative min-h-[16rem] flex-1 overflow-hidden"
        style={{ maskImage: 'linear-gradient(to bottom, #000 70%, transparent)' }}
      >
        {moment.tickets.map((ticket, index) => (
          <div
            key={ticket.key}
            className="absolute inset-x-0 top-0 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              transform: `translateY(${index * (HEIGHT + GAP)}px)`,
              opacity: index >= SHOWN ? 0 : 1,
            }}
          >
            <TicketCard ticket={ticket} arriving={index === 0 && !still} />
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-end justify-between gap-6 border-t border-current/25 pt-5">
        <p className="pb-1 text-sm opacity-85">Orders across Brixx today</p>
        <span className="[--foreground:var(--accent-foreground)] lg:[--text-3xl:var(--text-4xl)]">
          <AnimatedCounter value={moment.orders} decimals={0} />
        </span>
      </div>
    </div>
  );
}

function TicketCard({ ticket, arriving }: { ticket: Ticket; arriving: boolean }) {
  const { sample } = ticket;
  return (
    <div
      className={cx(
        'ticket-torn flex flex-col justify-between rounded-t-(--radius-panel) bg-(--surface) px-5 pt-4 pb-6 text-foreground',
        arriving && 'ticket-arrive',
      )}
      style={{ height: HEIGHT }}
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="truncate font-heading text-base font-semibold">{sample.business}</p>
        <span className="shrink-0 text-muted-foreground tabular-nums">{ticket.time}</span>
      </div>
      {sample.kind === 'order' ? (
        <>
          <p className="truncate text-sm">
            <span className="font-medium tabular-nums">{ticket.number}</span>{' '}
            <span className="text-text-secondary">
              {sample.online ? `Online store, ${sample.way.toLowerCase()}` : sample.way}
            </span>
            <span className="text-muted-foreground">, </span>
            <span className="tabular-nums text-muted-foreground">{sample.quantity} ×</span>{' '}
            {sample.item}
          </p>
          <div className="flex items-center justify-between gap-3">
            <span className="font-heading font-medium tabular-nums">{cedis(sample.total)}</span>
            <Badge tone="success" size="sm">
              {sample.paid === 'cash' ? 'Paid in cash' : 'Paid online'}
            </Badge>
          </div>
        </>
      ) : (
        <>
          <p className="truncate text-sm text-text-secondary">
            Asked to join Brixx from {sample.place}
          </p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{sample.sells}</span>
            <Badge tone="warning" size="sm">
              Waiting for approval
            </Badge>
          </div>
        </>
      )}
    </div>
  );
}
