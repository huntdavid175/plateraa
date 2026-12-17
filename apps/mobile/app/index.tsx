import { sub, type Pesewas } from '@brixx/shared';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  OPEN_SHIFT_SQL,
  advance,
  openDrawer,
  payCash,
  followDeliveryLink,
  placeOrder,
  requestLink,
  setOnHold,
  updateItems,
} from '../src/counter/actions';
import { toDraft, type Checkout, type LinkDetails } from '../src/counter/checkout';
import { asksForDrawer } from '../src/counter/drawer';
import { DrawerScreen } from '../src/counter/DrawerScreen';
import { DrawerSheet } from '../src/counter/DrawerSheet';
import {
  today,
  useCounter,
  useMenu,
  useNow,
  usePayBeforePrep,
  useQueue,
} from '../src/counter/hooks';
import { IncomingOrder } from '../src/counter/IncomingOrder';
import { waitingToAccept } from '../src/counter/incoming';
import { KitchenBar, KitchenBarSlot, useKitchenBarShown } from '../src/counter/KitchenBar';
import { KitchenScreen } from '../src/counter/KitchenScreen';
import { laneOf } from '../src/counter/lanes';
import { needsChoice, type MenuItem } from '../src/counter/menu';
import { MenuPane } from '../src/counter/MenuPane';
import { NavBar, NAV_BAR_HEIGHT, type CounterTab } from '../src/counter/NavBar';
import { upcomingNumber } from '../src/counter/numbers';
import { OptionsSheet } from '../src/counter/OptionsSheet';
import { OrderPane } from '../src/counter/OrderPane';
import { OrdersScreen } from '../src/counter/OrdersScreen';
import { PaymentSheet } from '../src/counter/PaymentSheet';
import { ticketLinesOf, type QueueOrder } from '../src/counter/queue';
import { QuickOrderSheet } from '../src/counter/QuickOrderSheet';
import { SaleDone, type Done } from '../src/counter/SaleDone';
import { StockScreen } from '../src/counter/StockScreen';
import { addToTicket, priceTicket, replaceLine, type TicketLine } from '../src/counter/ticket';
import { lateCount } from '../src/counter/views';
import { phoneWords } from '../src/counter/words';
import { problemText } from '../src/tablet/api';
import { newId } from '../src/tablet/ids';
import { useLocalQuery, useTablet } from '../src/tablet/TabletProvider';
import { useLookState } from '../src/ui/look-state';
import { SyncBanner } from '../src/ui/SyncBanner';
import { cedis, colors, font, radii, space, themedStyles } from '../src/ui/theme';

/** "Not now" on the drawer prompt lasts the trading day, across lock and unlock. */
let drawerSkippedOn: string | null = null;

/**
 * The counter: tabs for taking orders, following them (Orders) and cooking them (Kitchen).
 * Taking an order is two panes: the menu, and the order being typed in.
 */
export default function CounterScreen() {
  const { device, staff } = useTablet();
  const counter = useCounter();
  const menu = useMenu();
  const orders = useQueue();
  const payBeforePrep = usePayBeforePrep();
  const stored = useLocalQuery<{ value: string }>(
    `SELECT value FROM meta WHERE key = 'order_number'`,
  );
  const openShift = useLocalQuery<{ id: string }>(OPEN_SHIFT_SQL, [device?.deviceId ?? '']);
  // Kept through a change of look, made in Settings over the counter.
  const [tab, setTab] = useLookState<CounterTab>('counter.tab', 'counter');
  const [lines, setLines] = useLookState<TicketLine[]>('counter.lines', []);
  const [editing, setEditing] = useLookState<QueueOrder | null>('counter.editing', null);
  const [picking, setPicking] = useState<{ item: MenuItem; line?: TicketLine } | null>(null);
  const [charging, setCharging] = useState<Checkout | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; problem: boolean } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [quickId, setQuickId] = useState<string | null>(null);
  const [stepping, setStepping] = useState(false);
  const [skippedOn, setSkippedOn] = useState(drawerSkippedOn);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const itemsById = useMemo(
    () => new Map((menu ?? []).flatMap((category) => category.items).map((i) => [i.id, i])),
    [menu],
  );
  const onTicket = useMemo(() => {
    const counts = new Map<string, number>();
    for (const line of lines)
      counts.set(line.itemId, (counts.get(line.itemId) ?? 0) + line.quantity);
    return counts;
  }, [lines]);
  const cooking = useMemo(
    () => (orders ?? []).filter((order) => laneOf(order, payBeforePrep) === 'kitchen'),
    [orders, payBeforePrep],
  );
  const ready = useMemo(
    () => (orders ?? []).filter((order) => laneOf(order, payBeforePrep) === 'ready'),
    [orders, payBeforePrep],
  );
  const incoming = useMemo(
    () => waitingToAccept(orders ?? [], payBeforePrep).length > 0,
    [orders, payBeforePrep],
  );
  const now = useNow();
  const late = lateCount(cooking, now);
  const barShown = useKitchenBarShown(
    cooking.length + ready.length > 0,
    lines.length > 0 || editing !== null,
  );

  if (!counter || !device) return null;

  const number = upcomingNumber(stored?.[0]?.value, device.deviceCode, today());
  const quickOrder = quickId
    ? ((orders ?? []).find((order) => order.id === quickId) ?? null)
    : null;
  const drawerPrompt =
    tab === 'counter' &&
    !charging &&
    asksForDrawer({
      runsDrawer: staff?.capabilities.has('shift.operate') ?? false,
      drawerOpen: openShift === null ? null : openShift.length > 0,
      skippedOn,
      today: today(),
    });

  const say = (text: string) => setNotice({ text, problem: false });
  const fail = (error: unknown) => setNotice({ text: problemText(error), problem: true });
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };
  const clear = () => {
    setLines([]);
    setCharging(null);
    setResetKey((key) => key + 1);
  };

  const canChange = (line: TicketLine) => {
    const item = itemsById.get(line.itemId);
    return Boolean(item && (item.variants.length || item.groups.length));
  };
  const changeLine = (line: TicketLine) => {
    const item = itemsById.get(line.itemId);
    if (item) setPicking({ item, line });
  };
  const pick = (item: MenuItem) => {
    if (needsChoice(item)) {
      setPicking({ item });
      return;
    }
    setLines((current) =>
      addToTicket(current, {
        lineId: newId(),
        itemId: item.id,
        name: item.name,
        unitPrice: item.price,
        modifiers: [],
        quantity: 1,
      }),
    );
  };

  // Only the cart is checked here: who it's for is asked for in the payment sheet.
  const charge = (checkout: Checkout) => {
    try {
      if (!lines.length) throw new Error('Add something to the order first');
      setCharging(checkout);
    } catch (error) {
      fail(error);
    }
  };

  const hold = (checkout: Checkout) =>
    run(async () => {
      if (checkout.type === 'DELIVERY') {
        throw new Error('A delivery goes to the customer as soon as it’s saved. Use Charge.');
      }
      const placed = await placeOrder(counter, toDraft(checkout, lines, false));
      await setOnHold(counter, placed.orderId, true);
      clear();
      say(`${placed.displayNumber} is on hold. Find it under Orders, Held.`);
    });

  const paidCash = async (tendered: Pesewas, shiftId: string) => {
    const placed = await placeOrder(counter, toDraft(charging!, lines, false));
    await payCash(counter, { orderId: placed.orderId, shiftId, amount: placed.due, tendered });
    clear();
    setDone({
      number: placed.displayNumber,
      change: sub(tendered, placed.due),
      message: 'Paid in cash. It’s with the kitchen.',
    });
  };

  /**
   * A delivery (17 Dec): saved with no address or fee of its own. The server texts the customer
   * a page to pick their area and confirm the address, then pay by link or confirm cash on delivery.
   */
  const sentDelivery = async (details: LinkDetails, paidByLink: boolean) => {
    const draft = toDraft({ ...charging!, ...details }, lines, paidByLink);
    const placed = await placeOrder(counter, draft);
    const to = draft.customer!.phone;
    followDeliveryLink(counter, placed.orderId);
    clear();
    setDone({
      number: placed.displayNumber,
      change: null,
      message: paidByLink
        ? `Delivery link going to ${phoneWords(to)}: the customer adds their address and pays ${cedis(placed.due)}. It goes to the kitchen once it’s paid.`
        : `Delivery link going to ${phoneWords(to)}: the customer adds their address. It goes to the kitchen once they confirm.`,
    });
  };

  /** Saves the order and its payment link together; the link is texted once the tablet is online. */
  const sentLink = async (details: LinkDetails) => {
    if (charging?.type === 'DELIVERY') return sentDelivery(details, true);
    const draft = toDraft({ ...charging!, ...details }, lines, true);
    const placed = await placeOrder(counter, draft);
    const to = draft.customer!.phone;
    if (placed.due > 0) await requestLink(counter, placed.orderId, to);
    clear();
    setDone({
      number: placed.displayNumber,
      change: null,
      message: `Payment link for ${cedis(placed.due)} going to ${phoneWords(to)}. The order goes to the kitchen once it’s paid.`,
    });
  };

  const stepQuick = async (order: QueueOrder) => {
    setStepping(true);
    try {
      await advance(counter, order);
    } catch (error) {
      fail(error);
    } finally {
      setStepping(false);
      setQuickId(null);
    }
  };

  const skipDrawer = () => {
    drawerSkippedOn = today();
    setSkippedOn(drawerSkippedOn);
  };

  const startEdit = (order: QueueOrder) => {
    setEditing(order);
    setLines(ticketLinesOf(order));
    setTab('counter');
  };
  const stopEdit = () => {
    setEditing(null);
    clear();
  };
  const saveEdit = () =>
    run(async () => {
      if (!editing) return;
      if (!lines.length) {
        throw new Error('An order needs at least one item. To drop it, cancel the order.');
      }
      await updateItems(counter, editing.id, lines);
      say(`Saved the changes to ${editing.display_number}.`);
      setEditing(null);
      clear();
    });

  const charged = charging ? priceTicket(lines) : null;

  return (
    <View style={styles.screen}>
      {/* The kitchen at a glance, for whoever is on the till; the other tabs have the room. */}
      {tab === 'counter' && (
        <KitchenBarSlot shown={barShown}>
          <KitchenBar cooking={cooking} ready={ready} onOrder={(order) => setQuickId(order.id)} />
        </KitchenBarSlot>
      )}
      <SyncBanner offline={false} refused={false} />

      {tab === 'counter' && (
        <View style={styles.body}>
          <MenuPane menu={menu} onTicket={onTicket} onPick={pick} />
          <OrderPane
            number={number}
            lines={lines}
            onLines={setLines}
            canChange={canChange}
            onChangeLine={changeLine}
            editing={editing}
            onStopEditing={stopEdit}
            onSaveEdit={saveEdit}
            onCharge={charge}
            onHold={hold}
            busy={busy}
            resetKey={resetKey}
          />
        </View>
      )}
      {tab === 'orders' && (
        <OrdersScreen
          orders={orders}
          counter={counter}
          payBeforePrep={payBeforePrep}
          onEdit={startEdit}
        />
      )}
      {tab === 'kitchen' && (
        <KitchenScreen orders={orders} counter={counter} payBeforePrep={payBeforePrep} />
      )}
      {tab === 'drawer' && <DrawerScreen counter={counter} />}
      {tab === 'stock' && <StockScreen counter={counter} />}

      <NavBar tab={tab} onTab={setTab} late={late} />

      <OptionsSheet
        item={picking?.item ?? null}
        line={picking?.line}
        onClose={() => setPicking(null)}
        onAdd={(line) => {
          setLines((current) =>
            picking?.line ? replaceLine(current, line) : addToTicket(current, line),
          );
          setPicking(null);
        }}
      />

      {charging && charged && (
        <PaymentSheet
          visible
          onClose={() => setCharging(null)}
          counter={counter}
          summary={{
            number,
            lines: lines.map((line, index) => ({
              key: line.lineId,
              name: line.variantName ? `${line.name} (${line.variantName})` : line.name,
              detail: line.modifiers.map((m) => `+ ${m.name}`).join(', ') || undefined,
              quantity: line.quantity,
              total: charged.lines[index]!.lineTotal,
            })),
            total: charged.total,
          }}
          due={charged.total}
          allowLink
          phone={charging.phone}
          onCash={paidCash}
          onLink={sentLink}
          delivery={charging.type === 'DELIVERY'}
          onCashOnDelivery={(details) => sentDelivery(details, false)}
        />
      )}

      <QuickOrderSheet
        order={quickOrder}
        busy={stepping}
        onStep={(order) => void stepQuick(order)}
        onOpenKitchen={() => {
          setQuickId(null);
          setTab('kitchen');
        }}
        onClose={() => setQuickId(null)}
      />

      <DrawerSheet
        visible={drawerPrompt}
        onOpen={async (float) => {
          await openDrawer(counter, float);
        }}
        onSkip={skipDrawer}
      />

      <SaleDone done={done} onDismiss={() => setDone(null)} />

      <IncomingOrder
        orders={orders}
        counter={counter}
        payBeforePrep={payBeforePrep}
        onDone={say}
        onProblem={fail}
      />

      {notice && (
        <View
          style={[
            styles.toast,
            incoming && styles.toastRight,
            notice.problem && styles.toastProblem,
          ]}
          pointerEvents="none"
        >
          <Text style={[styles.toastText, notice.problem && styles.toastTextProblem]}>
            {notice.text}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  body: { flex: 1, flexDirection: 'row' },
  toast: {
    position: 'absolute',
    left: space.lg,
    bottom: NAV_BAR_HEIGHT + space.md,
    maxWidth: 560,
    backgroundColor: colors.inverse,
    borderRadius: radii.lg,
    paddingHorizontal: space.md,
    paddingVertical: 12,
  },
  /** Out of the way of a new order's card, which sits bottom left. */
  toastRight: { left: undefined, right: space.lg },
  toastProblem: { backgroundColor: colors.redSolid },
  toastText: { fontFamily: font.medium, fontSize: 15, color: colors.onInverse },
  toastTextProblem: { color: colors.onSolid },
}));
