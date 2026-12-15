import type { Station } from '@brixx/shared';
import { useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { problemText } from '../tablet/api';
import { Button } from '../ui/Button';
import { Chip, Segmented } from '../ui/controls';
import { colors, font, radii, space, themedStyles } from '../ui/theme';
import { advance, type Counter } from './actions';
import { useNow } from './hooks';
import { laneOf, urgency } from './lanes';
import { extrasText, type QueueOrder } from './queue';
import { kitchenSince, minutesSince } from './views';
import { SourceMark, isFromElsewhere } from './SourceMark';
import { TYPE_LABELS, nextStepLabel } from './words';

type View_ = 'cooking' | 'ready';

const LATE_WORDS = { normal: null, amber: 'getting late', red: 'late' } as const;

/**
 * The Windows app's kitchen is denser, like Toast's and Otter's kitchen screens (15 Dec, user
 * request): smaller tickets about 300 wide, as many across as fit (three from about 1,000 wide,
 * four at 1,280). The tablet keeps its big cards, read from two metres.
 */
const COMPACT = Platform.OS === 'web';
const COMPACT_CARD = 300;

function columnsFor(width: number): number {
  if (!COMPACT) return width >= 1100 ? 3 : 2;
  return Math.max(2, Math.floor((width - space.md * 2 + space.sm) / (COMPACT_CARD + space.sm)));
}

/**
 * The kitchen's view, readable from two metres: big order numbers and lines, a running time
 * whose band across the top of the card turns amber then red (with a word), and one tap to move
 * each order on. Cards in a row are the same height, so their buttons line up along the bottom.
 */
export function KitchenScreen({
  orders,
  counter,
  payBeforePrep,
}: {
  orders: QueueOrder[] | null;
  counter: Counter;
  payBeforePrep: boolean;
}) {
  const now = useNow();
  const [view, setView] = useState<View_>('cooking');
  const [station, setStation] = useState<Station | 'ALL'>('ALL');
  const [width, setWidth] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const cooking = (orders ?? []).filter((order) => laneOf(order, payBeforePrep) === 'kitchen');
  const ready = (orders ?? []).filter((order) => laneOf(order, payBeforePrep) === 'ready');
  const shown = (view === 'cooking' ? cooking : ready).filter(
    (order) =>
      view !== 'cooking' ||
      station === 'ALL' ||
      order.lines.some((line) => line.station === station),
  );
  const columns = columnsFor(width);
  const edge = COMPACT ? space.md : space.lg;
  const gap = COMPACT ? space.sm : space.md;
  const cardWidth =
    width > 0 ? Math.floor((width - edge * 2 - gap * (columns - 1)) / columns) : undefined;

  const step = async (order: QueueOrder) => {
    setBusyId(order.id);
    try {
      await advance(counter, order);
    } catch (error) {
      Alert.alert(`Order ${order.display_number}`, problemText(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, COMPACT && compact.bar]}>
        <Segmented
          options={[
            { value: 'cooking', label: `Cooking ${cooking.length}` },
            { value: 'ready', label: `Ready ${ready.length}` },
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'cooking' && (
          <View style={styles.stations}>
            <Chip label="All" selected={station === 'ALL'} onPress={() => setStation('ALL')} />
            <Chip
              label="Kitchen"
              selected={station === 'KITCHEN'}
              onPress={() => setStation('KITCHEN')}
            />
            <Chip
              label="Drinks"
              selected={station === 'DRINKS'}
              onPress={() => setStation('DRINKS')}
            />
          </View>
        )}
      </View>

      <ScrollView>
        {/* Measured inside the scroll area, so a scrollbar (Windows shows one) is left out and the
            last card of a row doesn't wrap onto the next. */}
        <View
          style={[styles.grid, COMPACT && compact.grid]}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {shown.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {view === 'cooking' ? 'Nothing to cook right now' : 'Nothing waiting to go out'}
              </Text>
              <Text style={styles.emptyHint}>
                {view === 'cooking'
                  ? 'Orders show up here as soon as they can be cooked.'
                  : 'Orders marked ready wait here until they’re handed over.'}
              </Text>
            </View>
          ) : (
            shown.map((order) => {
              const since = view === 'cooking' ? kitchenSince(order) : order.created_at_device;
              const late = urgency(since, order.prepMinutes, now);
              const lines =
                view === 'cooking' && station !== 'ALL'
                  ? order.lines.filter((line) => line.station === station)
                  : order.lines;
              const next = nextStepLabel(order.status, order.type);
              return (
                <View
                  key={order.id}
                  style={[styles.card, cardWidth ? { width: cardWidth } : styles.cardFallback]}
                >
                  <View
                    style={[
                      styles.cardHead,
                      COMPACT && compact.cardHead,
                      late === 'amber' && styles.headAmber,
                      late === 'red' && styles.headRed,
                    ]}
                  >
                    <Text style={[styles.number, COMPACT && compact.number]}>
                      {order.display_number}
                    </Text>
                    <View style={[styles.from, COMPACT && compact.from]}>
                      {isFromElsewhere(order.source) && (
                        <SourceMark source={order.source} size={COMPACT ? 26 : 40} />
                      )}
                      <Text style={[styles.source, COMPACT && compact.source]} numberOfLines={1}>
                        {TYPE_LABELS[order.type]}
                      </Text>
                    </View>
                    <View style={styles.time}>
                      <Text
                        style={[
                          styles.minutes,
                          COMPACT && compact.minutes,
                          late === 'amber' && styles.amberText,
                          late === 'red' && styles.redText,
                        ]}
                      >
                        {minutesSince(since, now)} min
                      </Text>
                      {LATE_WORDS[late] && (
                        <Text
                          style={[
                            styles.lateWord,
                            COMPACT && compact.lateWord,
                            late === 'amber' && styles.amberText,
                            late === 'red' && styles.redText,
                          ]}
                        >
                          {LATE_WORDS[late]}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={[styles.lines, COMPACT && compact.lines]}>
                    {lines.map((line) => {
                      const extras = extrasText(line);
                      return (
                        <View key={line.id} style={[styles.lineRow, COMPACT && compact.lineRow]}>
                          <Text style={[styles.qty, COMPACT && compact.qty]}>{line.quantity}×</Text>
                          <View style={styles.grow}>
                            <Text style={[styles.line, COMPACT && compact.line]}>
                              {line.name}
                              {line.variant_name ? ` (${line.variant_name})` : ''}
                            </Text>
                            {extras ? (
                              <Text style={[styles.extras, COMPACT && compact.extras]}>
                                {extras}
                              </Text>
                            ) : null}
                            {line.note ? (
                              <Text style={[styles.lineNote, COMPACT && compact.lineNote]}>
                                “{line.note}”
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                    {order.note ? (
                      <Text style={[styles.lineNote, COMPACT && compact.lineNote]}>
                        {order.note}
                      </Text>
                    ) : null}
                  </View>
                  {next && (
                    <View style={[styles.cardFoot, COMPACT && compact.cardFoot]}>
                      <Button
                        label={next}
                        size={COMPACT ? 'md' : 'lg'}
                        onPress={() => void step(order)}
                        busy={busyId === order.id}
                      />
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.ground },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  stations: { flexDirection: 'row', gap: space.sm },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
  },
  grow: { flex: 1 },
  empty: { width: '100%', alignItems: 'center', gap: 6, paddingTop: 96 },
  emptyTitle: { fontFamily: font.medium, fontSize: 20, color: colors.text2 },
  emptyHint: { fontFamily: font.regular, fontSize: 15, color: colors.muted },
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  cardFallback: { width: '48%' },
  /** The band says how long it's been: grey, then amber, then red, always with a word. */
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    backgroundColor: colors.track,
  },
  headAmber: { backgroundColor: colors.amberBg },
  headRed: { backgroundColor: colors.redTint },
  number: { fontFamily: font.monoMedium, fontSize: 36, lineHeight: 44, color: colors.ink },
  /** Bolt Food's, Chowdeck's or the online store's mark, then Pickup, Delivery or Dine-in. */
  from: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  source: { flexShrink: 1, fontFamily: font.medium, fontSize: 17, color: colors.text2 },
  time: { alignItems: 'flex-end' },
  minutes: { fontFamily: font.monoMedium, fontSize: 22, color: colors.text2 },
  lateWord: { fontFamily: font.semibold, fontSize: 14 },
  amberText: { color: colors.amberInk },
  redText: { color: colors.redInk },
  lines: { gap: 10, paddingHorizontal: space.md, paddingTop: 14, paddingBottom: space.md },
  lineRow: { flexDirection: 'row', gap: 10 },
  qty: {
    minWidth: 34,
    fontFamily: font.monoMedium,
    fontSize: 20,
    lineHeight: 26,
    color: colors.ink,
  },
  line: { fontFamily: font.medium, fontSize: 20, lineHeight: 26, color: colors.ink },
  /** Pushed to the bottom, so the buttons of a row of cards line up. */
  cardFoot: { marginTop: 'auto', paddingHorizontal: space.md, paddingBottom: space.md },
  extras: { fontFamily: font.regular, fontSize: 16, color: colors.muted },
  lineNote: {
    alignSelf: 'flex-start',
    fontFamily: font.medium,
    fontSize: 15,
    color: colors.amberInk,
    backgroundColor: colors.amberBg,
    borderRadius: radii.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    marginTop: 4,
  },
}));

/** The Windows app's denser tickets (see COMPACT): the same card, smaller. */
const compact = themedStyles(() => ({
  bar: { paddingHorizontal: space.md, paddingVertical: space.sm + 4 },
  grid: { gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.md },
  cardHead: { gap: space.sm, paddingHorizontal: 12, paddingVertical: 6 },
  number: { fontSize: 22, lineHeight: 28 },
  from: { gap: 6 },
  source: { fontSize: 13 },
  minutes: { fontSize: 15 },
  lateWord: { fontSize: 11 },
  lines: { gap: 6, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  lineRow: { gap: 6 },
  qty: { minWidth: 26, fontSize: 15, lineHeight: 20 },
  line: { fontSize: 15, lineHeight: 20 },
  extras: { fontSize: 13 },
  lineNote: { fontSize: 12, marginTop: 2 },
  cardFoot: { paddingHorizontal: 12, paddingBottom: 12 },
}));
