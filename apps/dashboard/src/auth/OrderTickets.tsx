import { useEffect, useState } from 'react';
import { AnimatedCounter } from '@/components/arc/animated-counter/animated-counter';
import { Badge } from '@/components/arc/badge/badge';
import { cedis } from '@/lib/money';
import { cn as cx } from '@/lib/utils';

/**
 * Beside sign-in (28 Nov, user request: "add life to it"): a made-up day at the counter
 * of a chop bar. Orders arrive one at a time from the counter (A…) and the online store (W…), and
 * "Sales today" counts each one only once it's paid, the way the real dashboard does: a payment
 * link waits, then turns paid on the next order. It's an illustration, so it's hidden from screen
 * readers, and with reduced motion it holds still on the first three tickets.
 */

type Way = 'Dine-in' | 'Pickup' | 'Delivery';
type Paid = 'cash' | 'online' | 'link';

interface Sample {
  online: boolean;
  way: Way;
  item: string;
  quantity: number;
  /** Pesewas. */
  total: number;
  paid: Paid;
}

const SAMPLES: readonly Sample[] = [
  {
    online: false,
    way: 'Pickup',
    item: 'Jollof rice with chicken',
    quantity: 2,
    total: 9000,
    paid: 'cash',
  },
  {
    online: true,
    way: 'Delivery',
    item: 'Waakye with egg and wele',
    quantity: 1,
    total: 6000,
    paid: 'online',
  },
  {
    online: false,
    way: 'Dine-in',
    item: 'Banku and grilled tilapia',
    quantity: 1,
    total: 8500,
    paid: 'cash',
  },
  {
    online: false,
    way: 'Delivery',
    item: 'Fried rice with sausage',
    quantity: 3,
    total: 13500,
    paid: 'link',
  },
  {
    online: true,
    way: 'Pickup',
    item: 'Kelewele with groundnuts',
    quantity: 2,
    total: 3000,
    paid: 'online',
  },
  {
    online: false,
    way: 'Pickup',
    item: 'Red red with plantain',
    quantity: 1,
    total: 4000,
    paid: 'cash',
  },
  {
    online: true,
    way: 'Delivery',
    item: 'Fufu with light soup, goat',
    quantity: 2,
    total: 12000,
    paid: 'online',
  },
  { online: false, way: 'Dine-in', item: 'Sobolo, large', quantity: 4, total: 4800, paid: 'cash' },
];

interface Ticket {
  key: number;
  number: string;
  time: string;
  sample: Sample;
  /** A payment link waits for one turn before it's paid. */
  waiting: boolean;
}

/** The most tickets kept (a tall screen); one more is kept underneath while it fades out. */
const SHOWN = 5;
/** Tickets brought in on opening, and held still for reduced motion. */
const OPENING = 3;
const HEIGHT = 112;
const GAP = 12;
const EVERY_MS = 3600;
/** The morning so far, so the figure doesn't start from nothing. */
const SALES_BEFORE = 184_500;

function clock(date: Date): string {
  return date
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(' ', ' ');
}

interface Day {
  tickets: Ticket[];
  /** Pesewas, paid orders only. */
  sales: number;
}

/** A fresh day: each call brings the next order and says what the panel shows after it. */
function startDay(): () => Day {
  const n = { sample: 0, counter: 15, online: 3, key: 0 };
  let tickets: Ticket[] = [];
  let sales = SALES_BEFORE;
  return () => {
    const sample = SAMPLES[n.sample % SAMPLES.length]!;
    n.sample += 1;
    const ticket: Ticket = {
      key: n.key++,
      number: sample.online ? `W${n.online++}` : `A${n.counter++}`,
      time: clock(new Date()),
      sample,
      waiting: sample.paid === 'link',
    };
    // A link sent on the last turn has been paid by now.
    for (const old of tickets) if (old.waiting) sales += old.sample.total;
    if (!ticket.waiting) sales += sample.total;
    tickets = [ticket, ...tickets.map((old) => ({ ...old, waiting: false }))].slice(0, SHOWN + 1);
    return { tickets, sales };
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

export function OrderTickets({ className }: { className?: string }) {
  const still = useReducedMotion();
  const [day, setDay] = useState<Day>(() => {
    if (!still) return { tickets: [], sales: SALES_BEFORE };
    const arrive = startDay();
    let held = arrive();
    for (let i = 1; i < OPENING; i += 1) held = arrive();
    return held;
  });

  useEffect(() => {
    if (still) return;
    // Started afresh on every run, so React's double run in development doesn't count twice.
    const arrive = startDay();
    const show = () => setDay(arrive());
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
      {/*
        As many tickets as the screen has room for, fading out at the bottom. On a laptop the
        stack gives way first (down to one ticket), so the total below never runs off the panel.
      */}
      <div
        className="relative min-h-[16rem] flex-1 overflow-hidden lg:min-h-[7.5rem]"
        style={{ maskImage: 'linear-gradient(to bottom, #000 70%, transparent)' }}
      >
        {day.tickets.map((ticket, index) => (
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
      <div className="mt-6 flex shrink-0 items-end justify-between gap-6 border-t border-current/25 pt-5 lg:[@media(max-height:800px)]:mt-4 lg:[@media(max-height:800px)]:pt-4">
        <p className="pb-1 text-sm opacity-85">Sales today</p>
        <span className="[--foreground:var(--accent-foreground)] lg:[@media(min-height:801px)]:[--text-3xl:var(--text-4xl)]">
          {/* Display only: the amount stays integer pesewas. */}
          <AnimatedCounter value={day.sales / 100} prefix="GH₵" decimals={2} />
        </span>
      </div>
    </div>
  );
}

function TicketCard({ ticket, arriving }: { ticket: Ticket; arriving: boolean }) {
  const { sample } = ticket;
  const status = ticket.waiting
    ? { tone: 'warning' as const, label: 'Waiting for payment' }
    : sample.paid === 'cash'
      ? { tone: 'success' as const, label: 'Paid in cash' }
      : { tone: 'success' as const, label: 'Paid online' };
  return (
    <div
      className={cx(
        'ticket-torn flex flex-col justify-between rounded-t-(--radius-panel) bg-(--surface) px-5 pt-4 pb-6 text-foreground',
        arriving && 'ticket-arrive',
      )}
      style={{ height: HEIGHT }}
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="flex items-baseline gap-2.5">
          <span className="font-heading text-base font-semibold tabular-nums">{ticket.number}</span>
          <span className="text-text-secondary">
            {sample.online ? `Online store, ${sample.way.toLowerCase()}` : sample.way}
          </span>
        </p>
        <span className="text-muted-foreground tabular-nums">{ticket.time}</span>
      </div>
      <p className="truncate text-sm">
        <span className="tabular-nums text-muted-foreground">{sample.quantity} ×</span>{' '}
        {sample.item}
      </p>
      <div className="flex items-center justify-between gap-3">
        <span className="font-heading font-medium tabular-nums">{cedis(sample.total)}</span>
        <Badge tone={status.tone} size="sm">
          {status.label}
        </Badge>
      </div>
    </div>
  );
}
