import { useSearchParams } from 'react-router';
import {
  DateRangePicker,
  type DateRangePreset,
} from '@/components/arc/date-range-picker/date-range-picker';
import SegmentedControl from '@/components/arc/segmented-control/segmented-control';
import { lastMonth, shiftDays } from '../../lib/expenses';
import { todayHere } from '../../lib/money';

export const RANGES = [
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'last', label: 'Last month' },
  { value: 'pick', label: 'Pick days' },
] as const;
export type Range = (typeof RANGES)[number]['value'];

/** The most the API reports on at once. */
export const MAX_DAYS = 92;
export const DAY_MS = 86_400_000;

function rangeOf(range: Exclude<Range, 'pick'>, today: string): { from: string; to: string } {
  if (range === 'week') return { from: shiftDays(today, -6), to: today };
  if (range === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  return lastMonth(today);
}

/** What's wrong with a picked range, in words, or null. */
function rangeProblem(from: string, to: string): string | null {
  if (from > to) return 'The first day comes after the last.';
  if ((Date.parse(to) - Date.parse(from)) / DAY_MS >= MAX_DAYS) {
    return `Pick ${MAX_DAYS} days or fewer.`;
  }
  return null;
}

/**
 * The days a screen covers (Reports, Cash): the last 7 days, this month, last month, or picked
 * days. They live in the address (`?range=`, and `from`/`to` for picked days), so a page can be
 * shared and figures elsewhere can link to the same days.
 */
export function useDayRange() {
  const [params, setParams] = useSearchParams();
  const today = todayHere();
  const range = RANGES.find((r) => r.value === params.get('range'))?.value ?? 'week';
  const { from, to } =
    range === 'pick'
      ? { from: params.get('from') ?? shiftDays(today, -6), to: params.get('to') ?? today }
      : rangeOf(range, today);
  const problem = range === 'pick' ? rangeProblem(from, to) : null;

  const choose = (next: Range) =>
    setParams(
      next === 'week' ? {} : next === 'pick' ? { range: next, from, to } : { range: next },
      { replace: true },
    );
  const pickDays = (first: string, last: string) =>
    setParams({ range: 'pick', from: first, to: last }, { replace: true });
  return { range, from, to, today, problem, choose, pickDays };
}

/** YYYY-MM-DD to a local Date and back, for the range picker. */
const toDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
const fromDate = (date: Date) => date.toLocaleDateString('en-CA');
const daysBack = (today: Date, days: number) =>
  new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);

/**
 * Shortcuts inside the calendar. The three common ranges already have their own buttons beside
 * it, so these are the others people reach for; none is longer than the API's 92 days.
 */
const PICK_PRESETS: DateRangePreset[] = [
  { label: 'Today', range: (today) => ({ start: today, end: today }) },
  {
    label: 'Yesterday',
    range: (today) => ({ start: daysBack(today, 1), end: daysBack(today, 1) }),
  },
  { label: 'Last 14 days', range: (today) => ({ start: daysBack(today, 13), end: today }) },
  { label: 'Last 30 days', range: (today) => ({ start: daysBack(today, 29), end: today }) },
  { label: 'Last 90 days', range: (today) => ({ start: daysBack(today, 89), end: today }) },
];

/**
 * The choice of days and, when they're picked, one calendar for both ends (28 Nov, user request:
 * the two From and To fields wrapped onto their own lines). Arc's range picker: tap the first day,
 * then the last, then Apply.
 */
export function DayRangePicker({ days }: { days: ReturnType<typeof useDayRange> }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SegmentedControl
        label="Which days"
        options={[...RANGES]}
        value={days.range}
        onValueChange={(value) => days.choose(value as Range)}
      />
      {days.range === 'pick' && (
        <PickedDays from={days.from} to={days.to} today={days.today} onPick={days.pickDays} />
      )}
    </div>
  );
}

/** One calendar for picked days, first to last, up to today (Reports, Cash, Expenses). */
export function PickedDays({
  from,
  to,
  today,
  onPick,
}: {
  from: string;
  to: string;
  today: string;
  onPick: (from: string, to: string) => void;
}) {
  return (
    <DateRangePicker
      label="Days to show"
      value={{ start: toDate(from), end: toDate(to) }}
      maxDate={toDate(today)}
      presets={PICK_PRESETS}
      weekStartsOn={1}
      locale="en-GB"
      onChange={(picked) => onPick(fromDate(picked.start), fromDate(picked.end))}
    />
  );
}
