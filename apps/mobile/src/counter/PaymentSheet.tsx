import { pesewas, sub, type Pesewas } from '@brixx/shared';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { problemText } from '../tablet/api';
import { useLocalQuery } from '../tablet/TabletProvider';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/controls';
import { Field, Label, PhoneField } from '../ui/Field';
import { CloseButton, Overlay } from '../ui/Sheet';
import { cedis, colors, font, radii, space, text, themedStyles } from '../ui/theme';
import { openDrawer, openShiftOf, type Counter } from './actions';
import { amountOf, plainAmount } from './amounts';
import { ghanaPhone, type LinkDetails } from './checkout';
import { AmountDisplay, Keypad } from './Keypad';
import { CASH_ON_DELIVERY_NOTE, DELIVERY_LINK_NOTE, DELIVERY_NOTE, LINK_NOTE } from './words';

export interface PaymentSummary {
  number: string;
  lines: { key: string; name: string; detail?: string; quantity: number; total: Pesewas }[];
  total: Pesewas;
}

/** `cod`: cash on delivery, for a delivery whose customer finishes it on their own page. */
type Mode = 'cash' | 'link' | 'drawer' | 'cod';

const NOTES = [2000, 5000, 10000, 20000].map(pesewas);

/**
 * Taking the money: the order on the left; on the right, cash (what they handed over, and the
 * change to give) or a payment link. The drawer is normally opened at unlock (`DrawerSheet`);
 * if that was skipped, the first cash sale opens it first.
 */
export function PaymentSheet({
  visible,
  onClose,
  counter,
  summary,
  due,
  allowLink,
  phone,
  onCash,
  onLink,
  delivery = false,
  onCashOnDelivery,
}: {
  visible: boolean;
  onClose: () => void;
  counter: Counter;
  summary: PaymentSummary;
  due: Pesewas;
  allowLink: boolean;
  /** A number already on the order (a delivery, or one being paid again), to start a link with. */
  phone: string;
  onCash: (tendered: Pesewas, shiftId: string) => Promise<void>;
  onLink: (details: LinkDetails) => Promise<void>;
  /**
   * A delivery (17 Dec): no cash at the counter. The customer is texted a page to give their
   * area and address, then pays by link, or confirms and pays the rider in cash. The sheet also
   * asks for their name and, if the caller gave it, the address.
   */
  delivery?: boolean;
  onCashOnDelivery?: (details: LinkDetails) => Promise<void>;
}) {
  const { width, height } = useWindowDimensions();
  const [mode, setMode] = useState<Mode>('cash');
  const [typed, setTyped] = useState('');
  const [floatTyped, setFloatTyped] = useState('');
  const [linkPhone, setLinkPhone] = useState(phone);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [shiftId, setShiftId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTyped('');
    setFloatTyped('');
    setLinkPhone(phone);
    setName('');
    setAddress('');
    setProblem(null);
    if (delivery) {
      setMode('link');
      return;
    }
    void openShiftOf(counter.engine.db, counter.deviceId).then((open) => {
      setShiftId(open);
      setMode(open ? 'cash' : 'drawer');
    });
  }, [visible, phone, counter, delivery]);

  // Who the number belongs to, so the person at the till can see the link is going to the
  // right customer before it goes out.
  const keyed = ghanaPhone(linkPhone) ?? '';
  const known = useLocalQuery<{ name: string | null }>(
    'SELECT name FROM customers WHERE phone = ? AND name IS NOT NULL LIMIT 1',
    [keyed],
  );
  const knownName = keyed ? known?.[0]?.name : null;
  const details = (): LinkDetails => ({
    phone: linkPhone,
    name: delivery ? name : '',
    address: delivery ? address : '',
  });

  const given = amountOf(typed);
  const enough = given !== null && given >= due;
  const floatAmount = amountOf(floatTyped) ?? pesewas(0);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await task();
    } catch (error) {
      setProblem(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  const openTheDrawer = () =>
    run(async () => {
      setShiftId(await openDrawer(counter, floatAmount));
      setMode('cash');
    });

  return (
    <Overlay
      visible={visible}
      onClose={onClose}
      width={Math.min(900, width - 48)}
      height={Math.min(680, height - 48)}
    >
      <View style={styles.sheet}>
        <View style={styles.summary}>
          <View style={styles.summaryHead}>
            <Label text="Order" />
            <Text style={styles.number}>{summary.number}</Text>
          </View>
          <ScrollView style={styles.grow} contentContainerStyle={styles.summaryLines}>
            {summary.lines.map((line) => (
              <View key={line.key} style={styles.summaryLine}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryName}>
                    {line.quantity > 1 && <Text style={styles.qty}>{line.quantity}× </Text>}
                    {line.name}
                  </Text>
                  <Text style={styles.summaryPrice}>{cedis(line.total)}</Text>
                </View>
                {line.detail ? <Text style={styles.summaryDetail}>{line.detail}</Text> : null}
              </View>
            ))}
          </ScrollView>
          <View style={styles.summaryTotal}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>{cedis(summary.total)}</Text>
          </View>
        </View>

        <View style={styles.pay}>
          <View style={styles.payHead}>
            {delivery ? (
              <Segmented
                options={[
                  { value: 'link', label: 'Payment link' },
                  { value: 'cod', label: 'Cash on delivery' },
                ]}
                value={mode}
                onChange={setMode}
              />
            ) : mode === 'drawer' ? (
              <Text style={styles.payTitle}>Open the cash drawer</Text>
            ) : allowLink ? (
              <Segmented
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'link', label: 'Payment link' },
                ]}
                value={mode}
                onChange={setMode}
              />
            ) : (
              <Text style={styles.payTitle}>Cash</Text>
            )}
            <CloseButton onPress={onClose} />
          </View>

          <ScrollView style={styles.grow} contentContainerStyle={styles.payBody}>
            {mode === 'drawer' && (
              <>
                <Text style={styles.body}>
                  Count the cash in the drawer before the first cash sale. That's the float it
                  starts with.
                </Text>
                <View style={styles.cashRow}>
                  <View style={styles.cashSide}>
                    <AmountDisplay label="Cash in the drawer now" typed={floatTyped} />
                  </View>
                  <Keypad value={floatTyped} onChange={setFloatTyped} />
                </View>
              </>
            )}

            {mode === 'cash' && (
              <>
                <View style={styles.quick}>
                  <View style={styles.grow}>
                    <Button
                      label="Exact"
                      kind="secondary"
                      size="md"
                      onPress={() => setTyped(plainAmount(due))}
                    />
                  </View>
                  {NOTES.filter((note) => note > due)
                    .slice(0, 2)
                    .map((note) => (
                      <View key={note} style={styles.grow}>
                        <Button
                          label={cedis(note)}
                          kind="secondary"
                          size="md"
                          onPress={() => setTyped(plainAmount(note))}
                        />
                      </View>
                    ))}
                </View>
                <View style={styles.cashRow}>
                  <View style={styles.cashSide}>
                    <Label text="To pay" />
                    <Text style={styles.toPay}>{cedis(due)}</Text>
                    <Label text="Cash given" />
                    <Text style={[styles.display, typed ? styles.displayOn : null]}>
                      GH₵ {typed || '0.00'}
                    </Text>
                    <Label text="Change to give" />
                    <Text style={[styles.change, enough && given! > due && styles.changeOn]}>
                      {enough ? cedis(sub(given!, due)) : '—'}
                    </Text>
                    {given !== null && !enough && (
                      <Text style={styles.short}>That's less than {cedis(due)}.</Text>
                    )}
                  </View>
                  <Keypad value={typed} onChange={setTyped} />
                </View>
              </>
            )}

            {(mode === 'link' || mode === 'cod') && (
              <>
                <Text style={styles.body}>
                  {!delivery
                    ? 'The customer gets a text with a link, and pays by MoMo.'
                    : mode === 'link'
                      ? DELIVERY_LINK_NOTE
                      : CASH_ON_DELIVERY_NOTE}
                </Text>
                <PhoneField
                  label="Customer phone"
                  required
                  value={linkPhone}
                  onChangeText={setLinkPhone}
                />
                {knownName && <Text style={styles.known}>Known customer: {knownName}</Text>}
                {delivery && (
                  <>
                    <Field
                      label="Name"
                      optional
                      value={name}
                      onChangeText={setName}
                      placeholder={knownName ?? undefined}
                    />
                    <View style={styles.addressField}>
                      <Field
                        label="Delivery address"
                        optional
                        value={address}
                        onChangeText={setAddress}
                        placeholder="House no., street, landmark"
                      />
                      <Text style={styles.hint}>{DELIVERY_NOTE}</Text>
                    </View>
                  </>
                )}
                {!delivery && <Text style={styles.note}>{LINK_NOTE}</Text>}
              </>
            )}
            {problem && <Text style={styles.problem}>{problem}</Text>}
          </ScrollView>

          <View style={styles.payFoot}>
            {mode === 'drawer' && (
              <Button
                label={`Open the drawer with ${cedis(floatAmount)}`}
                onPress={openTheDrawer}
                busy={busy}
              />
            )}
            {mode === 'cash' && (
              <Button
                label={enough ? `Take ${cedis(given!)} cash` : 'Take cash'}
                onPress={() => run(() => onCash(given!, shiftId!))}
                busy={busy}
                disabled={!enough || !shiftId}
              />
            )}
            {mode === 'link' && (
              <Button label="Send link" onPress={() => run(() => onLink(details()))} busy={busy} />
            )}
            {mode === 'cod' && onCashOnDelivery && (
              <Button
                label="Send link"
                onPress={() => run(() => onCashOnDelivery(details()))}
                busy={busy}
              />
            )}
          </View>
        </View>
      </View>
    </Overlay>
  );
}

const styles = themedStyles(() => ({
  sheet: { flex: 1, flexDirection: 'row' },
  grow: { flex: 1 },
  summary: {
    width: 300,
    backgroundColor: colors.ground,
    borderRightWidth: 1,
    borderRightColor: colors.tile,
  },
  summaryHead: {
    paddingHorizontal: space.lg,
    paddingTop: 28,
    paddingBottom: 20,
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.tile,
  },
  number: { fontFamily: font.monoMedium, fontSize: text.heading, color: colors.ink },
  summaryLines: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  summaryLine: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.tile },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  summaryName: { flex: 1, fontFamily: font.medium, fontSize: 15, color: colors.ink },
  qty: { fontFamily: font.mono, color: colors.muted },
  summaryPrice: { fontFamily: font.monoMedium, fontSize: 14, color: colors.ink },
  summaryDetail: { fontFamily: font.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  summaryTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: space.lg,
    paddingTop: 20,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: colors.tile,
  },
  summaryTotalLabel: { fontFamily: font.medium, fontSize: 15, color: colors.muted },
  summaryTotalValue: { fontFamily: font.monoMedium, fontSize: 22, color: colors.ink },
  pay: { flex: 1 },
  payHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 20,
  },
  payTitle: { fontFamily: font.semibold, fontSize: 18, color: colors.ink },
  payBody: { paddingHorizontal: 28, paddingTop: 20, paddingBottom: space.md, gap: 18 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.muted },
  note: { fontFamily: font.medium, fontSize: 14, color: colors.brandInk },
  known: { fontFamily: font.medium, fontSize: 14, color: colors.goodInk, marginTop: -12 },
  addressField: { gap: 6 },
  hint: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  toPay: {
    fontFamily: font.monoMedium,
    fontSize: text.huge,
    lineHeight: 48,
    color: colors.ink,
    marginBottom: space.sm,
  },
  quick: { flexDirection: 'row', gap: 10 },
  cashRow: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  cashSide: { flex: 1, gap: 6 },
  display: {
    minHeight: 56,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.field,
    paddingHorizontal: space.md,
    textAlignVertical: 'center',
    fontFamily: font.monoMedium,
    fontSize: 22,
    lineHeight: 52,
    color: colors.faint,
    marginBottom: space.sm,
  },
  displayOn: { borderColor: colors.brand, color: colors.ink },
  change: { fontFamily: font.monoMedium, fontSize: 36, lineHeight: 44, color: colors.faint },
  changeOn: { color: colors.good },
  short: { fontFamily: font.medium, fontSize: 14, color: colors.redInk },
  problem: { fontFamily: font.medium, fontSize: 15, color: colors.redInk },
  payFoot: {
    paddingHorizontal: 28,
    paddingTop: space.md,
    paddingBottom: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
}));
