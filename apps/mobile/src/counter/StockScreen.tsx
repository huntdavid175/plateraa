import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { problemText } from '../tablet/api';
import { useTablet } from '../tablet/TabletProvider';
import { categoryColours, colourOf, type CategoryColour } from '../ui/categories';
import { CheckCircleIcon, MinusCircleIcon, SearchIcon, Tick } from '../ui/icons';
import { cedis, colors, font, radii, space, text, themedStyles } from '../ui/theme';
import { addPortions, setSoldOut, type Counter } from './actions';
import { useCountPortions, useMenu } from './hooks';
import type { MenuCategory, MenuItem } from './menu';
import { PortionsSheet } from './PortionsSheet';

type Filter = 'all' | 'off';

const keyOf = (category: MenuCategory) => category.id ?? 'other';

/**
 * Menu availability (the Stock tab), laid out as the picture the user shared on 16 Dec: a bar
 * across the top with All and Unavailable, the categories down the left with how many items
 * each shows, and the items on the right as cards with their photo. Tapping a card picks it
 * (a category's box picks all of it), and the bar along the bottom marks what's picked
 * Available or Sold out today. Sold out lasts the trading day. With portion counts on, a card
 * shows what's left, and one picked item with a count record takes "Add portions".
 */
export function StockScreen({ counter }: { counter: Counter }) {
  const menu = useMenu();
  const countPortions = useCountPortions();
  const { device } = useTablet();
  const [filter, setFilter] = useState<Filter>('all');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [counting, setCounting] = useState<MenuItem | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [paneWidth, setPaneWidth] = useState(0);
  const scroller = useRef<ScrollView>(null);
  const sectionTops = useRef(new Map<string, number>());
  // While the cards glide to a tapped category, the categories they pass mustn't light up.
  const jumping = useRef(false);
  const settled = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settled.current), []);
  const colours = useMemo(() => categoryColours(menu ?? []), [menu]);

  const all = useMemo(() => (menu ?? []).flatMap((category) => category.items), [menu]);
  const offCount = all.filter((item) => item.soldOut).length;
  const words = query.trim().toLowerCase();
  // What each category shows under the filter and the search; empty categories stay in the
  // list on the left, with 0, as in the picture.
  const shown = useMemo(
    () =>
      (menu ?? []).map((category) => ({
        category,
        items: category.items.filter(
          (item) =>
            (filter === 'all' || item.soldOut) &&
            (!words || item.name.toLowerCase().includes(words)),
        ),
      })),
    [menu, filter, words],
  );
  const visible = shown.flatMap((section) => section.items);
  const pickedItems = all.filter((item) => picked.has(item.id));
  const first = shown.find((section) => section.items.length > 0);
  const current = active ?? (first ? keyOf(first.category) : null);

  // Two cards across, as in the picture; three on a wide Windows screen.
  const columns = paneWidth >= 1200 ? 3 : 2;
  const cardWidth =
    paneWidth > 0
      ? Math.floor((paneWidth - PANE_PADDING * 2 - CARD_GAP * (columns - 1)) / columns)
      : undefined;
  const photoSize = cardWidth ? Math.min(140, Math.round(cardWidth * 0.34)) : 104;

  const flip = (ids: string[], on: boolean) =>
    setPicked((now) => {
      const next = new Set(now);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const mark = async (soldOut: boolean) => {
    setBusy(true);
    try {
      for (const item of pickedItems) {
        if (item.soldOut !== soldOut) await setSoldOut(counter, item.id, soldOut);
      }
      setPicked(new Set());
    } catch (error) {
      Alert.alert('Menu availability', problemText(error));
    } finally {
      setBusy(false);
    }
  };

  /** Stops following the cards once they've been still for `ms`. */
  const settleAfter = (ms: number) => {
    clearTimeout(settled.current);
    settled.current = setTimeout(() => {
      jumping.current = false;
    }, ms);
  };

  const goTo = (key: string) => {
    setActive(key);
    const top = sectionTops.current.get(key);
    if (top === undefined) return;
    jumping.current = true;
    settleAfter(600); // in case the cards are already there and never move
    scroller.current?.scrollTo({ y: Math.max(0, top - 4), animated: true });
  };

  // The category in view lights up on the left as the cards scroll past; at the very bottom,
  // the last one, whose cards may be too few to reach the top.
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (jumping.current) {
      settleAfter(150);
      return;
    }
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const atEnd = contentOffset.y + layoutMeasurement.height >= contentSize.height - 2;
    const y = contentOffset.y + 24;
    let inView: string | null = null;
    for (const { category, items } of shown) {
      const top = sectionTops.current.get(keyOf(category));
      if (items.length > 0 && top !== undefined && (atEnd || top <= y)) inView = keyOf(category);
    }
    if (inView && inView !== active) setActive(inView);
  };

  if (!menu) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator color={colors.brand} style={styles.loading} />
      </View>
    );
  }

  const countable =
    pickedItems.length === 1 && pickedItems[0]!.stockItemId ? pickedItems[0]! : null;
  // Each button only when it would change something: Available needs a picked item that's sold
  // out, Sold out today one that's available.
  const allPicked = visible.length > 0 && visible.every((item) => picked.has(item.id));

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        {searching ? (
          <View style={styles.searchRow}>
            <View style={styles.searchField}>
              <SearchIcon color={colors.muted} />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder="Search the menu"
                placeholderTextColor={colors.faint}
                style={styles.searchInput}
                returnKeyType="search"
              />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSearching(false);
                setQuery('');
              }}
              style={({ pressed }) => [styles.headerButton, pressed && styles.headerPressed]}
            >
              <Text style={styles.headerButtonLabel}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.title} numberOfLines={1}>
              Menu availability
            </Text>
            <View style={styles.filters} accessibilityRole="tablist">
              <FilterTab
                label="All"
                count={all.length}
                on={filter === 'all'}
                onPress={() => setFilter('all')}
              />
              <FilterTab
                label="Unavailable"
                count={offCount}
                on={filter === 'off'}
                onPress={() => setFilter('off')}
              />
            </View>
            <View style={styles.headerEnd}>
              {device?.businessName ? (
                <View style={styles.business}>
                  <View style={styles.businessMark}>
                    <Text style={styles.businessInitial}>
                      {device.businessName.trim().charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.businessName} numberOfLines={1}>
                    {device.businessName}
                  </Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search the menu"
                onPress={() => setSearching(true)}
                style={({ pressed }) => [styles.iconButton, pressed && styles.headerPressed]}
              >
                <SearchIcon color={colors.ink} />
              </Pressable>
            </View>
          </>
        )}
      </View>

      <View style={styles.body}>
        <ScrollView style={styles.side} contentContainerStyle={styles.sideContent}>
          {shown.map(({ category, items }) => {
            const on = keyOf(category) === current && items.length > 0;
            return (
              <Pressable
                key={keyOf(category)}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: items.length === 0 }}
                disabled={items.length === 0}
                onPress={() => goTo(keyOf(category))}
                style={({ pressed }) => [
                  styles.sideRow,
                  on && styles.sideRowOn,
                  pressed && !on && styles.sideRowPressed,
                ]}
              >
                <Text style={[styles.sideName, on && styles.sideNameOn]} numberOfLines={1}>
                  {category.name}
                </Text>
                <Count value={items.length} strong={on} />
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          ref={scroller}
          style={styles.pane}
          contentContainerStyle={styles.paneContent}
          onLayout={(event) => setPaneWidth(event.nativeEvent.layout.width)}
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            clearTimeout(settled.current);
            jumping.current = false;
          }}
          scrollEventThrottle={32}
        >
          {visible.length === 0 && (
            <Text style={styles.empty}>
              {menu.length === 0
                ? "There's no menu on this tablet yet."
                : words
                  ? `Nothing on the menu matches “${query.trim()}”.`
                  : 'Everything is available today.'}
            </Text>
          )}
          {shown.map(({ category, items }) => {
            if (items.length === 0) return null;
            const ids = items.map((item) => item.id);
            const every = ids.every((id) => picked.has(id));
            const some = !every && ids.some((id) => picked.has(id));
            const colour = colourOf(colours, category.id);
            const rows: MenuItem[][] = [];
            for (let at = 0; at < items.length; at += columns) {
              rows.push(items.slice(at, at + columns));
            }
            return (
              <View
                key={keyOf(category)}
                style={styles.section}
                onLayout={(event) =>
                  sectionTops.current.set(keyOf(category), event.nativeEvent.layout.y)
                }
              >
                <View style={styles.sectionHead}>
                  <Checkbox
                    label={`Pick everything in ${category.name}`}
                    checked={every}
                    partial={some}
                    onPress={() => flip(ids, !every)}
                  />
                  <Text style={styles.sectionTitle}>{category.name}</Text>
                  <Count value={items.length} />
                </View>
                {rows.map((row) => (
                  <View key={row[0]!.id} style={styles.row}>
                    {row.map((item) => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        colour={colour}
                        width={cardWidth}
                        photoSize={photoSize}
                        picked={picked.has(item.id)}
                        showLeft={countPortions}
                        onPress={() => flip([item.id], !picked.has(item.id))}
                      />
                    ))}
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: allPicked }}
          accessibilityLabel={allPicked ? 'Pick nothing' : 'Pick everything shown'}
          disabled={visible.length === 0}
          onPress={() =>
            allPicked
              ? setPicked(new Set())
              : flip(
                  visible.map((item) => item.id),
                  true,
                )
          }
          style={styles.pickAll}
        >
          <Checkbox
            checked={allPicked}
            partial={!allPicked && picked.size > 0}
            label=""
            decorative
          />
          <Text style={styles.pickedCount}>{picked.size} selected</Text>
        </Pressable>
        <View style={styles.actionButtons}>
          {countPortions && (
            <ActionButton
              label="Add portions"
              disabled={!countable || busy}
              onPress={() => setCounting(countable)}
            />
          )}
          <ActionButton
            label="Available"
            icon="on"
            disabled={!pickedItems.some((item) => item.soldOut) || busy}
            onPress={() => void mark(false)}
          />
          <ActionButton
            label="Sold out today"
            icon="off"
            disabled={!pickedItems.some((item) => !item.soldOut) || busy}
            onPress={() => void mark(true)}
          />
        </View>
      </View>

      <PortionsSheet
        item={counting}
        onAdd={async (quantity) => {
          await addPortions(counter, counting!.stockItemId!, quantity);
          setCounting(null);
          setPicked(new Set());
        }}
        onClose={() => setCounting(null)}
      />
    </View>
  );
}

function FilterTab({
  label,
  count,
  on,
  onPress,
}: {
  label: string;
  count: number;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.filter, on && styles.filterOn]}
    >
      <Text style={[styles.filterLabel, on && styles.filterLabelOn]}>{label}</Text>
      <View style={[styles.filterCount, on && styles.filterCountOn]}>
        <Text style={[styles.filterCountLabel, on && styles.filterCountLabelOn]}>{count}</Text>
      </View>
    </Pressable>
  );
}

/** A small count on a rounded square: on the category rows and the section headings. */
function Count({ value, strong = false }: { value: number; strong?: boolean }) {
  return (
    <View style={[styles.count, strong && styles.countStrong]}>
      <Text style={[styles.countLabel, strong && styles.countLabelStrong]}>{value}</Text>
    </View>
  );
}

function Checkbox({
  label,
  checked,
  partial = false,
  onPress,
  decorative = false,
}: {
  label: string;
  checked: boolean;
  partial?: boolean;
  onPress?: () => void;
  /** Drawn inside something that is itself the checkbox. */
  decorative?: boolean;
}) {
  const filled = checked || partial;
  const box = (
    <View style={[styles.box, filled && styles.boxOn]}>
      {checked ? (
        <Tick color={colors.onBrand} size={12} />
      ) : partial ? (
        <View style={styles.boxDash} />
      ) : null}
    </View>
  );
  if (decorative) return box;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: partial ? 'mixed' : checked }}
      hitSlop={10}
      onPress={onPress}
    >
      {box}
    </Pressable>
  );
}

function ItemCard({
  item,
  colour,
  width,
  photoSize,
  picked,
  showLeft,
  onPress,
}: {
  item: MenuItem;
  colour: CategoryColour;
  width: number | undefined;
  photoSize: number;
  picked: boolean;
  showLeft: boolean;
  onPress: () => void;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={`${item.name}, ${item.soldOut ? 'sold out today' : 'available'}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        width ? { width } : styles.cardFallback,
        picked && styles.cardPicked,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.cardText}>
        <View style={styles.cardTop}>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.price}>
            {cedis(item.price)}
            {showLeft && item.left !== null ? ` · ${item.left} left` : ''}
          </Text>
        </View>
        {item.soldOut ? (
          <View style={styles.status}>
            <MinusCircleIcon color={colors.amber} on={colors.canvas} />
            <Text style={styles.statusOff}>Sold out today</Text>
          </View>
        ) : (
          <View style={styles.status}>
            <CheckCircleIcon color={colors.good} on={colors.canvas} />
            <Text style={styles.statusOn}>Available</Text>
          </View>
        )}
      </View>
      <View
        style={[
          styles.photo,
          { width: photoSize, height: photoSize, backgroundColor: colour.tint },
        ]}
      >
        {item.photoUrl && !broken ? (
          <Image
            source={{ uri: item.photoUrl }}
            style={styles.photoImage}
            resizeMode="cover"
            onError={() => setBroken(true)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Text style={[styles.photoInitial, { color: colour.ink }]}>
            {item.name.trim().charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function ActionButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon?: 'on' | 'off';
  disabled: boolean;
  onPress: () => void;
}) {
  const ink = disabled ? colors.disabled : colors.onBrand;
  const ground = disabled ? colors.tile : colors.brand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        disabled && styles.actionDisabled,
        pressed && styles.actionPressed,
      ]}
    >
      {icon === 'on' && <CheckCircleIcon color={ink} on={ground} size={22} />}
      {icon === 'off' && <MinusCircleIcon color={ink} on={ground} size={22} />}
      <Text style={[styles.actionLabel, disabled && styles.actionLabelDisabled]}>{label}</Text>
    </Pressable>
  );
}

const PANE_PADDING = space.md + 4;
const CARD_GAP = space.md;

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  loading: { marginTop: space.xl },

  header: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md + 4,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.canvas,
  },
  title: {
    flex: 1,
    fontFamily: font.medium,
    fontSize: text.total,
    color: colors.ink,
  },
  filters: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  filter: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    borderRadius: radii.xl,
  },
  filterOn: { backgroundColor: colors.brand },
  filterLabel: { fontFamily: font.medium, fontSize: text.heading, color: colors.ink },
  filterLabelOn: { color: colors.onBrand },
  filterCount: {
    minWidth: 30,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.md,
    alignItems: 'center',
    backgroundColor: colors.tile,
  },
  filterCountOn: { backgroundColor: colors.brandPressed },
  filterCountLabel: {
    fontFamily: font.medium,
    fontSize: text.small,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
  filterCountLabelOn: { color: colors.onBrand },
  headerEnd: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: space.sm,
  },
  business: {
    flexShrink: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 10,
    paddingRight: space.md,
    borderRadius: radii.lg,
    backgroundColor: colors.ground,
  },
  businessMark: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
  },
  businessInitial: { fontFamily: font.semibold, fontSize: text.body, color: colors.ink },
  businessName: { flexShrink: 1, fontFamily: font.medium, fontSize: 18, color: colors.ink },
  iconButton: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ground,
  },
  headerPressed: { backgroundColor: colors.tilePressed },
  searchRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  searchField: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.ground,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontFamily: font.regular,
    fontSize: 18,
    color: colors.ink,
  },
  headerButton: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radii.lg,
    backgroundColor: colors.ground,
  },
  headerButtonLabel: { fontFamily: font.medium, fontSize: text.body, color: colors.ink },

  body: { flex: 1, flexDirection: 'row' },
  side: {
    width: '28%',
    minWidth: 240,
    maxWidth: 360,
    flexGrow: 0,
    borderRightWidth: 1,
    borderRightColor: colors.line,
    backgroundColor: colors.canvas,
  },
  sideContent: { padding: space.md, gap: space.xs },
  sideRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md + 4,
    borderRadius: radii.xl,
  },
  sideRowOn: { backgroundColor: colors.brand },
  sideRowPressed: { backgroundColor: colors.ground },
  sideName: { flex: 1, fontFamily: font.medium, fontSize: text.heading + 2, color: colors.ink },
  sideNameOn: { color: colors.onBrand },
  count: {
    minWidth: 26,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: radii.md,
    alignItems: 'center',
    backgroundColor: colors.ground,
  },
  countStrong: { backgroundColor: colors.canvas },
  countLabel: {
    fontFamily: font.medium,
    fontSize: text.small,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
  countLabelStrong: { color: colors.ink },

  pane: { flex: 1, backgroundColor: colors.track },
  paneContent: { padding: PANE_PADDING, gap: space.lg, paddingBottom: space.xl },
  empty: {
    marginTop: space.lg,
    fontFamily: font.regular,
    fontSize: text.body,
    color: colors.muted,
    textAlign: 'center',
  },
  section: { gap: CARD_GAP },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 },
  sectionTitle: { fontFamily: font.medium, fontSize: text.total + 2, color: colors.ink },
  row: { flexDirection: 'row', gap: CARD_GAP },

  card: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: colors.canvas,
    backgroundColor: colors.canvas,
  },
  cardFallback: { flex: 1 },
  cardPicked: { borderColor: colors.brand },
  cardPressed: { opacity: 0.85 },
  cardText: { flex: 1, justifyContent: 'space-between', gap: space.sm },
  cardTop: { gap: 4 },
  name: { fontFamily: font.medium, fontSize: 19, lineHeight: 24, color: colors.ink },
  price: {
    fontFamily: font.regular,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
    color: colors.muted,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  statusOn: { fontFamily: font.medium, fontSize: 17, color: colors.goodInk },
  statusOff: { fontFamily: font.medium, fontSize: 17, color: colors.amberInk },
  photo: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: { width: '100%', height: '100%' },
  photoInitial: { fontFamily: font.semibold, fontSize: 36 },

  actions: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md + 4,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.canvas,
  },
  pickAll: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 6,
  },
  pickedCount: {
    fontFamily: font.medium,
    fontSize: text.heading + 2,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
  actionButtons: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  action: {
    flexBasis: 240,
    flexShrink: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: space.md,
    borderRadius: radii.lg,
    backgroundColor: colors.brand,
  },
  actionDisabled: { backgroundColor: colors.tile },
  actionPressed: { backgroundColor: colors.brandPressed },
  actionLabel: { fontFamily: font.medium, fontSize: text.heading, color: colors.onBrand },
  actionLabelDisabled: { color: colors.disabled },

  box: {
    width: 26,
    height: 26,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.disabled,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { borderColor: colors.brand, backgroundColor: colors.brand },
  boxDash: { width: 12, height: 2.5, borderRadius: 1, backgroundColor: colors.onBrand },
}));
