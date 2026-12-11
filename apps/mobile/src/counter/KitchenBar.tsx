import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { EASE_OUT, prefersLessMotion, usePressScale } from '../ui/press';
import { colors, font, plural, radii, space, text, themed, themedStyles } from '../ui/theme';
import { useNow } from './hooks';
import { urgency } from './lanes';
import type { QueueOrder } from './queue';
import { SourceMark, isFromElsewhere, sourceName } from './SourceMark';
import { kitchenSince, minutesSince } from './views';
import { kindLabel } from './words';

/** How tall the bar is: room for an order card with a little air around it. */
export const KITCHEN_BAR_HEIGHT = 92;

type Tone = 'normal' | 'amber' | 'red' | 'ready';

/** A card's tile and pill. Late orders keep their amber and red, always with a word. */
const TONES = themed(() => ({
  normal: {
    tile: colors.track,
    number: colors.ink,
    pill: colors.cookingBg,
    word: colors.cookingInk,
  },
  amber: {
    tile: colors.amberBg,
    number: colors.amberInk,
    pill: colors.amberBg,
    word: colors.amberInk,
  },
  red: { tile: colors.redTint, number: colors.redInk, pill: colors.redTint, word: colors.redInk },
  ready: {
    tile: colors.readyBg,
    number: colors.readyInk,
    pill: colors.readyBg,
    word: colors.readyInk,
  },
}));

/**
 * Whether the Counter tab shows the kitchen bar: only while something is cooking or ready, so an
 * empty kitchen gives the menu the room. It only appears or goes while no order is being typed
 * in, so the menu never slides under a finger mid-order; a payment that lands meanwhile waits
 * until the order is charged or cleared (the Kitchen button's late count covers the wait).
 */
export function useKitchenBarShown(inKitchen: boolean, typing: boolean) {
  const [shown, setShown] = useState(inKitchen);
  useEffect(() => {
    if (!typing) setShown(inKitchen);
  }, [inKitchen, typing]);
  return shown;
}

/** The bar's room on the Counter tab, opening and closing in a short slide. */
export function KitchenBarSlot({ shown, children }: { shown: boolean; children: ReactNode }) {
  const height = useRef(new Animated.Value(shown ? KITCHEN_BAR_HEIGHT : 0)).current;
  useEffect(() => {
    const to = shown ? KITCHEN_BAR_HEIGHT : 0;
    if (prefersLessMotion()) {
      height.setValue(to);
      return;
    }
    // Height can't run on the native driver; the bar is a single row, so this stays smooth.
    Animated.timing(height, {
      toValue: to,
      duration: 200,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
  }, [shown, height]);
  return <Animated.View style={[styles.slot, { height }]}>{children}</Animated.View>;
}

/** Where a finished order goes next. */
const HANDOVER = { PICKUP: 'pickup', DINE_IN: 'table', DELIVERY: 'delivery' } as const;

const itemsOf = (order: QueueOrder) =>
  plural(
    order.lines.reduce((sum, line) => sum + line.quantity, 0),
    'item',
  );

/** One order in the bar: its number, who it's for, how far it's got. */
function OrderCard({
  order,
  tone,
  pill,
  route,
  label,
  onPress,
}: {
  order: QueueOrder;
  tone: Tone;
  pill: string;
  route: string;
  label: string;
  onPress: () => void;
}) {
  const press = usePressScale();
  const look = TONES[tone];
  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          isFromElsewhere(order.source) ? `${label}, from ${sourceName(order.source)}` : label
        }
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={styles.card}
      >
        <View style={[styles.tile, { backgroundColor: look.tile }]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.number, { color: look.number }]}
          >
            {order.display_number}
          </Text>
          {isFromElsewhere(order.source) && (
            <View style={styles.badge}>
              <SourceMark source={order.source} size={22} />
            </View>
          )}
        </View>
        <View style={styles.words}>
          <View style={styles.top}>
            <Text numberOfLines={1} style={styles.name}>
              {order.customer_name || kindLabel(order)}
            </Text>
            <View style={[styles.pill, { backgroundColor: look.pill }]}>
              <Text style={[styles.pillWord, { color: look.word }]}>{pill}</Text>
            </View>
          </View>
          <Text numberOfLines={1} style={styles.route}>
            {route}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * The bar across the top of the Counter tab: the kitchen at a glance, so a one-tablet counter
 * never leaves the till. A card for each order cooking (turning amber, then red) and each one
 * ready to hand over; tapping one shows it with its next step. Only on the Counter tab (11 Dec):
 * the other tabs show these orders themselves, or need the room, and the connection is in the
 * nav bar.
 */
export function KitchenBar({
  cooking,
  ready,
  onOrder,
}: {
  cooking: QueueOrder[];
  ready: QueueOrder[];
  /** An order in the bar was tapped: show it, with its next step. */
  onOrder: (order: QueueOrder) => void;
}) {
  const now = useNow();

  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.grow}
        contentContainerStyle={styles.content}
      >
        {cooking.length === 0 && ready.length === 0 && (
          <Text style={styles.none}>Nothing cooking yet</Text>
        )}
        {cooking.map((order) => {
          const since = kitchenSince(order);
          const late = urgency(since, order.prepMinutes, now);
          const minutes = minutesSince(since, now);
          const pill = late === 'red' ? 'Late' : late === 'amber' ? 'Getting late' : 'In process';
          return (
            <OrderCard
              key={order.id}
              order={order}
              tone={late}
              pill={pill}
              route={`${itemsOf(order)} → kitchen · ${minutes}m`}
              label={`Order ${order.display_number}, ${itemsOf(order)}, cooking for ${minutes} minutes${late === 'red' ? ', late' : late === 'amber' ? ', getting late' : ''}`}
              onPress={() => onOrder(order)}
            />
          );
        })}
        {ready.map((order) => {
          const onTheWay = order.status === 'OUT_FOR_DELIVERY';
          return (
            <OrderCard
              key={order.id}
              order={order}
              tone="ready"
              pill={onTheWay ? 'On the way' : 'Ready'}
              route={`${itemsOf(order)} → ${HANDOVER[order.type]}`}
              label={`Order ${order.display_number}, ${itemsOf(order)}, ${onTheWay ? 'out for delivery' : 'ready'}`}
              onPress={() => onOrder(order)}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => ({
  bar: {
    height: KITCHEN_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: colors.canvas,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  grow: { flex: 1 },
  slot: { overflow: 'hidden' },
  content: { alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  none: { fontFamily: font.regular, fontSize: text.small, color: colors.muted },
  card: {
    width: 268,
    height: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  tile: {
    width: 52,
    height: 52,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  number: { fontFamily: font.monoMedium, fontSize: 18 },
  /** Bolt Food's, Chowdeck's or the online store's mark on the tile's corner, ringed off it. */
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    padding: 2,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  words: { flex: 1, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, fontFamily: font.medium, fontSize: text.body, color: colors.ink },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radii.pill },
  pillWord: { fontFamily: font.semibold, fontSize: text.label },
  route: { fontFamily: font.regular, fontSize: 13, color: colors.muted },
}));
