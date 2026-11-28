import { useEffect, useState } from 'react';
import { AnimatedCounter } from '@/components/arc/animated-counter/animated-counter';
import { cn as cx } from '@/lib/utils';
import { BUSINESSES, GHANA_OUTLINE, GHANA_VIEWBOX, TOWNS } from './ghana-map';

/**
 * Beside sign-in (28 Nov, user request: a map of Ghana in place of the tickets): a dot for each
 * business, gathered around real towns, and a ripple from one of them whenever it takes an order,
 * while "Orders across Brixx today" counts up. The businesses and orders are invented. It's an
 * illustration, so it's hidden from screen readers, and with reduced motion it holds still.
 */

/** A ripple: which business, and a key so the same business can ripple again. */
interface Ping {
  key: number;
  business: number;
}

/** Ripples kept at once; each is gone well before it's pushed out. */
const KEPT = 6;
/** The day so far, so the count doesn't start from nothing. */
const ORDERS_BEFORE = 312;

/** Where each named town's label sits, from its centre, in map units (100 to a degree). */
const LABELS: Record<string, { dx: number; dy: number; anchor?: 'end' }> = {
  Accra: { dx: 10, dy: 44 },
  Kumasi: { dx: 50, dy: 8 },
  Tamale: { dx: 40, dy: 8 },
  Takoradi: { dx: 6, dy: 40, anchor: 'end' },
};

/** How many businesses each town has, for the glow under the busy ones. */
const PER_TOWN = BUSINESSES.reduce<number[]>((counts, business) => {
  counts[business.town] = (counts[business.town] ?? 0) + 1;
  return counts;
}, []);

function useReducedMotion(): boolean {
  const [reduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  return reduced;
}

export function BusinessMap({ className }: { className?: string }) {
  const still = useReducedMotion();
  const [pings, setPings] = useState<Ping[]>([]);
  const [orders, setOrders] = useState(ORDERS_BEFORE);

  useEffect(() => {
    if (still) return;
    let key = 0;
    let timer = 0;
    // An order somewhere every half second to a second, busy towns more often (they have more dots).
    const next = () => {
      timer = window.setTimeout(
        () => {
          if (!document.hidden) {
            const business = Math.floor(Math.random() * BUSINESSES.length);
            setPings((shown) => [{ key: key++, business }, ...shown].slice(0, KEPT));
            setOrders((count) => count + 1);
          }
          next();
        },
        500 + Math.random() * 600,
      );
    };
    next();
    return () => window.clearTimeout(timer);
  }, [still]);

  const lit = new Set(pings.slice(0, 2).map((ping) => ping.business));

  return (
    <div className={cx('flex min-h-0 flex-col', className)} aria-hidden>
      <div className="relative min-h-[18rem] flex-1">
        <svg
          viewBox={GHANA_VIEWBOX}
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 size-full overflow-visible"
        >
          <defs>
            <radialGradient id="town-glow">
              <stop offset="0" stopColor="currentColor" stopOpacity={0.3} />
              <stop offset="1" stopColor="currentColor" stopOpacity={0} />
            </radialGradient>
          </defs>
          <path
            d={GHANA_OUTLINE}
            fill="currentColor"
            fillOpacity={0.1}
            stroke="currentColor"
            strokeOpacity={0.45}
            strokeWidth={1.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {/* The busiest towns glow: the more businesses, the wider. */}
          {TOWNS.map((town, index) => {
            const count = PER_TOWN[index] ?? 0;
            if (count < 4) return null;
            return (
              <circle
                key={town.name}
                cx={town.x}
                cy={town.y}
                r={24 + count * 4}
                fill="url(#town-glow)"
              />
            );
          })}
          {pings.map((ping) => {
            const at = BUSINESSES[ping.business]!;
            return (
              <circle
                key={ping.key}
                className="map-ping"
                cx={at.x}
                cy={at.y}
                r={8}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {BUSINESSES.map((at, index) => (
            <circle
              key={index}
              cx={at.x}
              cy={at.y}
              r={lit.has(index) ? 9 : 6.5}
              fill="currentColor"
              fillOpacity={lit.has(index) ? 1 : 0.7}
              className="transition-[r,fill-opacity] duration-500"
            />
          ))}
          {TOWNS.filter((town) => town.label).map((town) => {
            const place = LABELS[town.name] ?? { dx: 14, dy: 7 };
            return (
              <text
                key={town.name}
                x={town.x + place.dx}
                y={town.y + place.dy}
                textAnchor={place.anchor ?? 'start'}
                fill="currentColor"
                className="font-medium"
                style={{ fontSize: 24 }}
              >
                {town.name}
              </text>
            );
          })}
        </svg>
      </div>
      <div className="mt-6 flex items-end justify-between gap-6 border-t border-current/25 pt-5">
        <p className="pb-1 text-sm opacity-85">Orders across Brixx today</p>
        <span className="[--foreground:var(--accent-foreground)] lg:[--text-3xl:var(--text-4xl)]">
          <AnimatedCounter value={orders} decimals={0} />
        </span>
      </div>
    </div>
  );
}
