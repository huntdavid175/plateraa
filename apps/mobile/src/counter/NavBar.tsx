import { DELIVERY_PLATFORMS } from '@brixx/shared';
import { useRouter } from 'expo-router';
import { type ReactElement } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import type { SyncState } from '../offline/engine';
import { useEngineState, useLocalQuery, useTablet } from '../tablet/TabletProvider';
import { usePersonColour } from '../tablet/person-colours';
import { initialOf } from '../ui/people';
import {
  CounterIcon,
  DrawerIcon,
  KitchenIcon,
  MoreIcon,
  OrdersIcon,
  StockIcon,
  type IconProps,
} from '../ui/icons';
import { colors, font, plural, radii, space, text, themedStyles } from '../ui/theme';

/** The online store and every delivery app, for the count of orders waiting to be accepted. */
const OUTSIDE_SOURCES = ['STOREFRONT', ...DELIVERY_PLATFORMS]
  .map((source) => `'${source}'`)
  .join(', ');

export type CounterTab = 'counter' | 'orders' | 'kitchen' | 'drawer' | 'stock';

/** How tall the bar is, so a screen can keep its own things clear of it. */
export const NAV_BAR_HEIGHT = 68;

const TABS: readonly {
  value: CounterTab;
  label: string;
  Icon: (props: IconProps) => ReactElement;
}[] = [
  { value: 'counter', label: 'Counter', Icon: CounterIcon },
  { value: 'orders', label: 'Orders', Icon: OrdersIcon },
  { value: 'kitchen', label: 'Kitchen', Icon: KitchenIcon },
  { value: 'drawer', label: 'Drawer', Icon: DrawerIcon },
  { value: 'stock', label: 'Stock', Icon: StockIcon },
];

/** Online, offline (grey-blue) or signed out, always as a word. Settings' Sync shows it too. */
export function connectionOf(state: SyncState | null) {
  if (!state || state.connection === 'unknown') {
    return { word: 'Connecting', dot: colors.faint, ink: colors.muted };
  }
  if (state.connection === 'signed-out') {
    return { word: 'Signed out', dot: colors.red, ink: colors.redInk };
  }
  if (state.connection === 'offline') {
    return {
      word: state.pending ? `Offline · ${state.pending} waiting` : 'Offline',
      dot: colors.offlineInk,
      ink: colors.offlineInk,
    };
  }
  if (state.pending) {
    return { word: `Uploading ${state.pending}`, dot: colors.online, ink: colors.goodInk };
  }
  return { word: 'Online', dot: colors.online, ink: colors.goodInk };
}

/**
 * The bar along the bottom of the counter: who is on the till, one button per part of the app
 * (an icon and a word, the one in use in the brand colour), and More. A POS keeps its menu down
 * here, within reach of both thumbs on a tablet standing on the counter. The connection sits
 * before More, so it shows on every tab; Kitchen carries a red count of orders running late,
 * since the kitchen bar shows only on the Counter tab.
 */
export function NavBar({
  tab,
  onTab,
  late,
}: {
  tab: CounterTab;
  onTab: (tab: CounterTab) => void;
  /** Orders cooking that are late. */
  late: number;
}) {
  const { engine, staff, lock } = useTablet();
  const state = useEngineState(engine);
  const router = useRouter();
  // Orders from outside (the online store and the delivery apps) waiting for someone to accept.
  const toAccept =
    useLocalQuery<{ count: number }>(
      `SELECT count(*) AS count FROM orders
        WHERE source IN (${OUTSIDE_SOURCES}) AND status = 'NEW'`,
    )?.[0]?.count ?? 0;
  const refused = state?.needsAttention ?? 0;
  const connection = connectionOf(state);
  // The colour they were picked by on the lock screen, carried through to the till.
  const personColour = usePersonColour();
  const colour = personColour(staff?.id ?? '');
  const runsDrawer = staff?.capabilities.has('shift.operate') ?? false;
  const countsStock = staff?.capabilities.has('stock.count') ?? false;
  const tabs = TABS.filter((option) =>
    option.value === 'drawer' ? runsDrawer : option.value === 'stock' ? countsStock : true,
  );

  /** The name sits next to the tabs, so a mis-tap shouldn't throw someone off the till. */
  const askToLock = () =>
    Alert.alert(
      'Lock the tablet?',
      'Whoever uses it next types their PIN. An order being typed in is cleared; saved orders are safe.',
      [
        { text: 'Stay on', style: 'cancel' },
        { text: 'Lock', onPress: lock },
      ],
    );

  return (
    <View style={styles.bar} accessibilityRole="tablist">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${staff?.displayName ?? ''}, tap to lock the tablet`}
        onPress={askToLock}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      >
        <View style={[styles.avatar, { backgroundColor: colour.tint }]}>
          <Text style={[styles.initials, { color: colour.ink }]}>
            {initialOf(staff?.displayName ?? '')}
          </Text>
        </View>
        <Text style={[styles.label, styles.name]} numberOfLines={1}>
          {staff?.displayName}
        </Text>
      </Pressable>

      {tabs.map((option) => {
        const on = option.value === tab;
        const count = option.value === 'orders' ? toAccept : option.value === 'kitchen' ? late : 0;
        const said =
          option.value === 'orders'
            ? `${plural(count, 'online order')} to accept`
            : `${plural(count, 'order')} late`;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={count ? `${option.label}, ${said}` : option.label}
            onPress={() => onTab(option.value)}
            style={({ pressed }) => [styles.item, on ? styles.itemOn : pressed && styles.pressed]}
          >
            <View style={styles.glyph}>
              <option.Icon color={on ? colors.brand : colors.muted} />
              {count > 0 && (
                <Count value={count} tone={option.value === 'kitchen' ? 'red' : 'brand'} />
              )}
            </View>
            <Text style={[styles.label, on && styles.labelOn]}>{option.label}</Text>
          </Pressable>
        );
      })}

      <View style={styles.status} accessibilityLabel={`Connection: ${connection.word}`}>
        <View style={[styles.dot, { backgroundColor: connection.dot }]} />
        <Text style={[styles.statusWord, { color: connection.ink }]} numberOfLines={1}>
          {connection.word}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={refused ? `More, ${plural(refused, 'change')} refused` : 'More'}
        onPress={() => router.push('/settings')}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      >
        <View style={styles.glyph}>
          <MoreIcon color={colors.muted} />
          {refused > 0 && <Count value={refused} tone="red" />}
        </View>
        <Text style={styles.label}>More</Text>
      </Pressable>
    </View>
  );
}

/** A count on an icon: online orders to accept, orders running late, or changes refused. */
function Count({ value, tone }: { value: number; tone: 'brand' | 'red' }) {
  return (
    <View style={[styles.count, tone === 'red' && styles.countRed]}>
      <Text style={styles.countText}>{value > 9 ? '9+' : value}</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  bar: {
    height: NAV_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: space.md,
    backgroundColor: colors.canvas,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  item: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radii.md,
  },
  pressed: { backgroundColor: colors.track },
  itemOn: { backgroundColor: colors.brandTint },
  glyph: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: font.semibold, fontSize: 13 },
  label: { fontFamily: font.medium, fontSize: 15, color: colors.muted },
  /** A long name mustn't push the tabs off an 8" tablet. */
  name: { maxWidth: 120 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusWord: { fontFamily: font.medium, fontSize: text.small },
  labelOn: { fontFamily: font.semibold, color: colors.brandInk },
  count: {
    position: 'absolute',
    top: -7,
    right: -11,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countRed: { backgroundColor: colors.redSolid },
  countText: { fontFamily: font.semibold, fontSize: 11, color: colors.onBrand },
}));
