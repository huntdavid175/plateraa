import { useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  View,
  type AccessibilityActionEvent,
} from 'react-native';
import boltFoodLogo from '../../assets/platforms/bolt-food.png';
import chowdeckLogo from '../../assets/platforms/chowdeck.png';
import { usePressScale } from '../ui/press';
import { cedis, colors, font, plural, radii, space, themedStyles } from '../ui/theme';
import { acceptOrder, cancelOrder, type Counter } from './actions';
import { useNow } from './hooks';
import {
  DECLINE_REASONS,
  OUTSIDE_NAMES,
  PREP_MOST,
  PREP_STEP,
  prepStop,
  waitingToAccept,
} from './incoming';
import { KITCHEN_BAR_HEIGHT } from './KitchenBar';
import { NAV_BAR_HEIGHT } from './NavBar';
import { extrasText, type QueueOrder } from './queue';
import { minutesSince } from './views';
import { TYPE_LABELS } from './words';

/**
 * A new order from outside (Bolt Food, Chowdeck, or the online store when it asks staff to accept
 * first), as a card at the bottom left of every tab: who, how it's going out, how much, and
 * Decline or Accept, without leaving what's being typed in. Opened up it lists the items and
 * the note, and the prep time can be set for how busy the kitchen is. With more than one
 * waiting, the oldest shows first.
 */
export function IncomingOrder({
  orders,
  counter,
  payBeforePrep,
  onDone,
  onProblem,
}: {
  orders: QueueOrder[] | null;
  counter: Counter;
  payBeforePrep: boolean;
  onDone: (message: string) => void;
  onProblem: (error: unknown) => void;
}) {
  const waiting = waitingToAccept(orders ?? [], payBeforePrep);
  const order = waiting[0];
  if (!order) return null;
  return (
    <View pointerEvents="box-none" style={styles.dock}>
      <OrderCard
        key={order.id}
        order={order}
        more={waiting.length - 1}
        counter={counter}
        onDone={onDone}
        onProblem={onProblem}
      />
    </View>
  );
}

function OrderCard({
  order,
  more,
  counter,
  onDone,
  onProblem,
}: {
  order: QueueOrder;
  more: number;
  counter: Counter;
  onDone: (message: string) => void;
  onProblem: (error: unknown) => void;
}) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [prep, setPrep] = useState(() => prepStop(order.prepMinutes));
  const [busy, setBusy] = useState(false);

  const from = OUTSIDE_NAMES[order.source] ?? 'Online';
  const count = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const age = minutesSince(order.created_at_device, now);

  const act = async (task: () => Promise<void>, message: string) => {
    setBusy(true);
    try {
      await task();
      onDone(message);
    } catch (error) {
      onProblem(error);
      setBusy(false);
    }
  };
  const accept = () =>
    act(
      () => acceptOrder(counter, order, prep),
      `Accepted ${order.display_number}. Ready in ${prep} min.`,
    );
  const decline = (reason: string) =>
    act(async () => {
      await cancelOrder(counter, order.id, `Declined: ${reason}`);
    }, `Declined ${order.display_number}.`);

  return (
    <View style={[styles.card, open && styles.cardOpen]}>
      <View style={styles.head}>
        <SourceTile source={order.source} />
        <View style={styles.grow}>
          <Text style={styles.title}>New order</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {from} · {order.display_number}
            {more > 0 ? ` · ${more} more waiting` : ''}
          </Text>
        </View>
        <Text style={styles.age}>{age < 1 ? 'Now' : `${age}m`}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={open ? 'Show less' : 'Show the items and prep time'}
          onPress={() => setOpen((was) => !was)}
          hitSlop={6}
          style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
        >
          <View style={[styles.chevron, open ? styles.chevronUp : styles.chevronDown]} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>
            {order.customer_name ?? `${from} customer`}
          </Text>
          <Text style={styles.total}>{cedis(order.total)}</Text>
        </View>
        <View style={styles.chips}>
          <Tag text={TYPE_LABELS[order.type]} />
          <Tag text={plural(count, 'item')} />
          {order.external_reference ? <Tag text={`#${order.external_reference}`} /> : null}
          {order.pay_on_collection === 1 ? <Tag text="Cash when collected" /> : null}
        </View>

        {open && (
          <>
            {order.type === 'DELIVERY' && order.delivery_address ? (
              <Text style={styles.address} numberOfLines={2}>
                To {order.delivery_address}
              </Text>
            ) : null}
            {order.note ? (
              <View style={styles.note}>
                <Text style={styles.noteLabel}>Note</Text>
                <Text style={styles.noteText}>“{order.note}”</Text>
              </View>
            ) : null}
            <ScrollView style={styles.lines} contentContainerStyle={styles.linesInner}>
              {order.lines.map((line) => {
                const extras = extrasText(line);
                return (
                  <View key={line.id} style={styles.line}>
                    <View style={styles.qty}>
                      <Text style={styles.qtyText}>{line.quantity}</Text>
                    </View>
                    <View style={styles.grow}>
                      <Text style={styles.lineName}>
                        {line.name}
                        {line.variant_name ? ` (${line.variant_name})` : ''}
                      </Text>
                      {extras ? <Text style={styles.extras}>{extras}</Text> : null}
                    </View>
                    <Text style={styles.linePrice}>{cedis(line.line_total)}</Text>
                  </View>
                );
              })}
            </ScrollView>
            <View style={styles.prep}>
              <View style={styles.prepHead}>
                <Text style={styles.prepLabel}>Prep time</Text>
                <Text style={styles.prepValue}>{prep} min</Text>
              </View>
              <PrepSlider value={prep} onChange={setPrep} />
              <View style={styles.prepEnds}>
                <Text style={styles.prepEnd}>{PREP_STEP} min</Text>
                <Text style={styles.prepEnd}>{PREP_MOST} min</Text>
              </View>
            </View>
          </>
        )}
      </View>

      {declining ? (
        <View style={styles.decline}>
          <Text style={styles.declineAsk}>Why decline {order.display_number}?</Text>
          {DECLINE_REASONS.map((reason) => (
            <CardButton
              key={reason}
              label={reason}
              kind="quiet"
              disabled={busy}
              onPress={() => void decline(reason)}
            />
          ))}
          <CardButton
            label="Keep it"
            kind="plain"
            disabled={busy}
            onPress={() => setDeclining(false)}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          <CardButton
            label="Decline"
            kind="decline"
            disabled={busy}
            onPress={() => setDeclining(true)}
          />
          <CardButton
            label={open ? `Accept · ${prep} min` : 'Accept'}
            kind="accept"
            disabled={busy}
            grow
            onPress={() => void accept()}
          />
        </View>
      )}
    </View>
  );
}

/**
 * Bolt Food's and Chowdeck's own logos, so where an order came from reads at a glance; the online
 * store keeps its letter tile.
 */
function SourceTile({ source }: { source: QueueOrder['source'] }) {
  const logo = PLATFORM_LOGOS[source as keyof typeof PLATFORM_LOGOS];
  if (logo) {
    return (
      <Image
        source={logo}
        style={styles.tile}
        accessibilityLabel={OUTSIDE_NAMES[source as keyof typeof PLATFORM_LOGOS]}
      />
    );
  }
  return (
    <View style={[styles.tile, styles.storeTile]}>
      <Text style={styles.tileText}>W</Text>
    </View>
  );
}

const PLATFORM_LOGOS = {
  BOLT_FOOD: boltFoodLogo,
  CHOWDECK: chowdeckLogo,
};

function Tag({ text }: { text: string }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

type CardKind = 'accept' | 'decline' | 'quiet' | 'plain';

function CardButton({
  label,
  kind,
  onPress,
  disabled,
  grow = false,
}: {
  label: string;
  kind: CardKind;
  onPress: () => void;
  disabled: boolean;
  grow?: boolean;
}) {
  const press = usePressScale();
  return (
    <Animated.View style={[press.style, grow && styles.grow]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [
          styles.button,
          BUTTONS[kind],
          pressed && PRESSED[kind],
          disabled && styles.disabled,
        ]}
      >
        <Text style={[styles.buttonText, kind === 'plain' && styles.buttonTextPlain]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const BUTTONS = themedStyles(() => ({
  accept: { backgroundColor: colors.accept },
  decline: { backgroundColor: colors.redSolid, paddingHorizontal: 22 },
  quiet: { backgroundColor: colors.popupRaised },
  plain: { backgroundColor: 'transparent' },
}));

const PRESSED = themedStyles(() => ({
  accept: { backgroundColor: colors.acceptPressed },
  decline: { opacity: 0.85 },
  quiet: { backgroundColor: colors.popupLine },
  plain: { backgroundColor: colors.popupRaised },
}));

const THUMB = 26;

/**
 * Prep time in fives, from 5 to 60 minutes: drag or tap along the track. Its children let
 * touches through, so where the finger is is always measured from the track itself.
 */
function PrepSlider({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const width = useRef(0);
  const last = useRef(value);
  last.current = value;
  const stops = PREP_MOST / PREP_STEP;
  const at = (x: number) => {
    const usable = Math.max(1, width.current - THUMB);
    const fraction = Math.min(1, Math.max(0, (x - THUMB / 2) / usable));
    const minutes = prepStop(PREP_STEP + fraction * (PREP_MOST - PREP_STEP));
    if (minutes !== last.current) onChange(minutes);
  };
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => at(event.nativeEvent.locationX),
      onPanResponderMove: (event) => at(event.nativeEvent.locationX),
    }),
  ).current;

  const fraction = (value - PREP_STEP) / (PREP_MOST - PREP_STEP);
  const onAction = (event: AccessibilityActionEvent) => {
    const step = event.nativeEvent.actionName === 'increment' ? PREP_STEP : -PREP_STEP;
    onChange(prepStop(value + step));
  };

  return (
    <View
      {...responder.panHandlers}
      onLayout={(event) => {
        width.current = event.nativeEvent.layout.width;
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Prep time"
      accessibilityValue={{ text: `${value} minutes` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      style={styles.slider}
    >
      <View pointerEvents="none" style={styles.rail}>
        <View style={styles.track} />
        <View style={[styles.filled, { width: `${fraction * 100}%` }]} />
        <View style={styles.ticks}>
          {Array.from({ length: stops }, (_, index) => (
            <View key={index} style={styles.tick} />
          ))}
        </View>
      </View>
      <View
        pointerEvents="none"
        style={[styles.thumbLane, { left: `${fraction * 100}%`, marginLeft: -fraction * THUMB }]}
      >
        <View style={styles.thumb} />
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  dock: {
    position: 'absolute',
    left: space.lg,
    top: KITCHEN_BAR_HEIGHT + space.md,
    bottom: NAV_BAR_HEIGHT + space.md,
    justifyContent: 'flex-end',
  },
  card: {
    width: 380,
    maxHeight: '100%',
    backgroundColor: colors.popup,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.popupLine,
    elevation: 10,
    overflow: 'hidden',
  },
  cardOpen: { width: 420 },
  grow: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.popupLine,
  },
  tile: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeTile: { backgroundColor: colors.readyBg },
  tileText: { fontFamily: font.semibold, fontSize: 18, color: colors.readyInk },
  title: { fontFamily: font.semibold, fontSize: 17, color: colors.onPopup },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.onPopupMuted, marginTop: 1 },
  age: { fontFamily: font.mono, fontSize: 14, color: colors.onPopupMuted },
  toggle: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.popupRaised,
  },
  togglePressed: { backgroundColor: colors.popupLine },
  chevron: {
    width: 10,
    height: 10,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.onPopup,
  },
  chevronDown: { transform: [{ rotate: '45deg' }], marginTop: -4 },
  chevronUp: { transform: [{ rotate: '-135deg' }], marginTop: 4 },
  body: { paddingHorizontal: space.md, paddingTop: 14, gap: 10, flexShrink: 1 },
  who: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  name: { flex: 1, fontFamily: font.semibold, fontSize: 19, color: colors.onPopup },
  total: { fontFamily: font.monoMedium, fontSize: 18, color: colors.onPopup },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    backgroundColor: colors.popupRaised,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagText: { fontFamily: font.medium, fontSize: 13, color: colors.onPopup },
  address: { fontFamily: font.regular, fontSize: 14, color: colors.onPopupMuted },
  note: {
    backgroundColor: colors.popupRaised,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noteLabel: { fontFamily: font.medium, fontSize: 12, color: colors.onPopupMuted },
  noteText: { fontFamily: font.regular, fontSize: 15, color: colors.onPopup, marginTop: 2 },
  lines: { flexGrow: 0, flexShrink: 1 },
  linesInner: { gap: 8, paddingVertical: 2 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  qty: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 4,
    borderRadius: radii.sm,
    backgroundColor: colors.popupRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: { fontFamily: font.monoMedium, fontSize: 14, color: colors.onPopup },
  lineName: { fontFamily: font.medium, fontSize: 16, color: colors.onPopup, marginTop: 2 },
  extras: { fontFamily: font.regular, fontSize: 13, color: colors.onPopupMuted, marginTop: 1 },
  linePrice: { fontFamily: font.mono, fontSize: 15, color: colors.onPopup, marginTop: 3 },
  prep: {
    borderTopWidth: 1,
    borderTopColor: colors.popupLine,
    paddingTop: 10,
    marginTop: 2,
  },
  prepHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  prepLabel: { fontFamily: font.medium, fontSize: 14, color: colors.onPopupMuted },
  prepValue: { fontFamily: font.semibold, fontSize: 17, color: colors.onPopup },
  prepEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  prepEnd: { fontFamily: font.regular, fontSize: 12, color: colors.onPopupMuted },
  slider: { height: 44, justifyContent: 'center' },
  rail: { marginHorizontal: THUMB / 2, height: 4, justifyContent: 'center' },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.popupLine,
  },
  filled: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.onPopup,
  },
  ticks: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tick: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.onPopupMuted },
  thumbLane: { position: 'absolute', width: THUMB, height: THUMB },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.onPopup,
    borderWidth: 3,
    borderColor: colors.accept,
  },
  actions: { flexDirection: 'row', gap: 10, padding: space.md },
  decline: { padding: space.md, gap: 8 },
  declineAsk: { fontFamily: font.semibold, fontSize: 16, color: colors.onPopup, marginBottom: 2 },
  button: {
    minHeight: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  disabled: { opacity: 0.5 },
  buttonText: { fontFamily: font.semibold, fontSize: 17, color: colors.onSolid },
  buttonTextPlain: { color: colors.onPopupMuted, fontFamily: font.medium },
}));
