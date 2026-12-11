import { useMutation } from '@tanstack/react-query';
import { useState, type AnchorHTMLAttributes, type FormEvent, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Badge } from '@/components/arc/badge/badge';
import { Button, type ButtonSize, type ButtonVariant } from '@/components/arc/button/button';
import buttonStyles from '@/components/arc/button/button.module.css';
import { Dialog, DialogContent } from '@/components/arc/dialog/dialog';
import { DonutChart } from '@/components/arc/donut-chart/donut-chart';
import { Skeleton } from '@/components/arc/skeleton/skeleton';
import { Textarea } from '@/components/arc/textarea/textarea';
import type { Tablet } from '@/lib/api';
import { sentence, tabletAlertWords } from '@/lib/format';
import { refreshAll } from '@/lib/query';
import { cn } from '@/lib/utils';

type ButtonLinkProps = { variant?: ButtonVariant; size?: ButtonSize } & (
  LinkProps | AnchorHTMLAttributes<HTMLAnchorElement>
);

/**
 * A link dressed as Arc's Button (its own stylesheet), so it stands beside one at the same height
 * and shape. Arc's Button is always a <button>; a link keeps middle-click and "copy link". `to`
 * moves within the console, `href` goes out (a store, a phone call, WhatsApp).
 */
export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: ButtonLinkProps) {
  const classes = cn(buttonStyles.button, buttonStyles[variant], buttonStyles[size], className);
  return 'to' in props ? (
    <Link {...props} className={classes} />
  ) : (
    <a {...props} className={classes} />
  );
}

/**
 * Every change the team makes asks why, and the reason goes into the audit log with their name.
 * Arc's dialog: what will happen, the reason, Cancel and the action at the bottom right.
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  action,
  danger,
  ok,
  send,
  children,
  ready = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  action: string;
  danger?: boolean;
  /** The toast once it's done. */
  ok: string;
  send: (reason: string) => Promise<unknown>;
  /** More fields above the reason (a new PIN). */
  children?: ReactNode;
  ready?: boolean;
}) {
  const [reason, setReason] = useState('');
  const change = useMutation({
    mutationFn: () => send(reason.trim()),
    meta: { ok, quiet: true },
    onSuccess: () => {
      void refreshAll();
      setReason('');
      onOpenChange(false);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) change.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent title={title} description={description}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {children}
          <Textarea
            label="Why"
            description="Kept in the audit log with your name. The vendor doesn’t see it."
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
          />
          {change.error && (
            <Alert tone="danger" title="That didn’t work">
              {change.error.message}
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={danger ? 'danger' : 'primary'}
              loading={change.isPending}
              disabled={!ready || reason.trim().length < 3}
            >
              {action}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A tablet's state in one badge, with the words, never colour alone. */
export function TabletBadge({ tablet }: { tablet: Tablet }) {
  if (tablet.signedOut) return <Badge>Signed out</Badge>;
  const alert = tablet.alerts[0];
  if (alert) {
    return (
      <Badge tone={alert.kind === 'WAITING' ? 'warning' : 'danger'}>
        {tabletAlertWords(alert)}
      </Badge>
    );
  }
  return <Badge tone="success">In sync</Badge>;
}

const LINK_TONES: Record<string, 'success' | 'danger' | 'warning' | 'neutral'> = {
  PAID: 'success',
  FAILED: 'danger',
  SENT: 'warning',
  QUEUED: 'warning',
  EXPIRED: 'neutral',
};

export function LinkBadge({ status }: { status: string }) {
  return <Badge tone={LINK_TONES[status] ?? 'neutral'}>{sentence(status)}</Badge>;
}

/** A panel's body while it loads: Arc's skeleton, in the panel's own padding. */
export function Loading({ lines = 5, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('border-t px-5 py-5', className)}>
      <Skeleton lines={lines} />
    </div>
  );
}

/**
 * An Arc table inside a panel, with the panel as its only frame (`.panel-table` in index.css).
 * It scrolls sideways inside the panel on a phone, never the page.
 */
export function TableScroll({ children }: { children: ReactNode }) {
  return (
    <div className="panel-table overflow-x-auto overscroll-x-contain border-t">{children}</div>
  );
}

/**
 * A row's trend inside a table cell: orders per day as a thin line, the last day dotted. Arc's
 * sparkline is a whole metric with its own label, too big for a cell.
 */
export function TrendLine({ values, label }: { values: number[]; label: string }) {
  if (!values.length) return null;
  const w = 112;
  const h = 28;
  const max = Math.max(1, ...values);
  const x = (i: number) => (values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 4) + 2);
  const y = (v: number) => h - 3 - (v / max) * (h - 6);
  const last = values.length - 1;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={label}
      className="block"
    >
      <polyline
        points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={x(last)} cy={y(values[last]!)} r="2.5" fill="var(--accent)" />
    </svg>
  );
}

const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];

/**
 * Arc's donut beside our own legend: the donut's built-in legend squeezes the labels to a letter
 * in a half-width panel. Each part keeps its colour, count and share, so colour is never alone.
 */
export function ShareDonut({
  label,
  totalLabel,
  unit,
  emptyLabel,
  data,
}: {
  label: string;
  totalLabel: string;
  unit: string;
  emptyLabel: string;
  data: {
    key: string;
    label: string;
    value: number;
    color?: string;
    /** A second line, such as what they came to. */ note?: string;
  }[];
}) {
  const parts = data.map((d, i) => ({ ...d, color: d.color ?? SERIES[i % SERIES.length]! }));
  const total = parts.reduce((sum, d) => sum + d.value, 0);
  // Hovering a row lights its part of the ring, as the dashboard's built-in legend does; a part
  // clicked on the ring stays picked once the pointer leaves the list.
  const [hovered, setHovered] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const active = hovered ?? picked;
  // Ring beside the list when the panel has room for both, else above it: by the panel's width,
  // not the window's, so it holds in a third of the page as well as a half.
  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-5 @md:flex-row @md:gap-8">
        <div className="w-[200px] shrink-0">
          <DonutChart
            label={label}
            unit={unit}
            totalLabel={totalLabel}
            size={200}
            thickness={18}
            legend={false}
            emptyLabel={emptyLabel}
            data={parts}
            activeKey={active}
            onActiveChange={setPicked}
          />
        </div>
        {total > 0 && (
          <ul
            className="flex w-full min-w-0 flex-1 flex-col divide-y"
            onMouseLeave={() => setHovered(null)}
          >
            {parts.map((d) => (
              <li
                key={d.key}
                className={cn(
                  'flex cursor-default items-center gap-3 py-2 text-sm transition-opacity',
                  active && active !== d.key && 'opacity-50',
                )}
                onMouseEnter={() => setHovered(d.key)}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: d.color }}
                  aria-hidden
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{d.label}</span>
                  {d.note && (
                    <span className="truncate text-xs text-muted-foreground">{d.note}</span>
                  )}
                </span>
                <span className="font-mono tabular-nums">{d.value.toLocaleString('en-GH')}</span>
                <span className="w-10 text-right font-mono text-muted-foreground tabular-nums">
                  {Math.round((d.value / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
