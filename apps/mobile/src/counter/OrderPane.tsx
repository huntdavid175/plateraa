import { type OrderType } from '@brixx/shared';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/controls';
import { cedis, colors, font, space, text, themedStyles } from '../ui/theme';
import { emptyCheckout, type Checkout } from './checkout';
import { useOffersDineIn } from './hooks';
import type { QueueOrder } from './queue';
import { priceTicket, type TicketLine } from './ticket';
import { TicketLines } from './TicketLines';
import { TYPE_LABELS } from './words';

/**
 * The order being typed in at the counter: dine-in (where the owner offers it), pickup or
 * delivery, the lines and the total, with Charge and Hold pinned at the bottom. A phone call is
 * typed in here too. The column holds only the cart: the customer's number (and a delivery's
 * name and address) are asked for at the payment sheet, where the link needs them (17 Dec, user
 * request).
 */
export function OrderPane({
  number,
  lines,
  onLines,
  canChange,
  onChangeLine,
  editing,
  onStopEditing,
  onSaveEdit,
  onCharge,
  onHold,
  busy,
  resetKey,
}: {
  number: string;
  lines: TicketLine[];
  onLines: (update: (lines: TicketLine[]) => TicketLine[]) => void;
  canChange: (line: TicketLine) => boolean;
  onChangeLine: (line: TicketLine) => void;
  editing: QueueOrder | null;
  onStopEditing: () => void;
  onSaveEdit: () => void;
  onCharge: (checkout: Checkout) => void;
  onHold: (checkout: Checkout) => void;
  busy: boolean;
  /** Changes after a sale, emptying the form. */
  resetKey: number;
}) {
  const types: OrderType[] = useOffersDineIn()
    ? ['DINE_IN', 'PICKUP', 'DELIVERY']
    : ['PICKUP', 'DELIVERY'];
  const [picked, setPicked] = useState<OrderType | null>(null);
  // Until someone picks, the first choice: Dine-in where it's offered, otherwise Pickup.
  const type = picked && types.includes(picked) ? picked : types[0]!;
  const body = useRef<ScrollView>(null);
  const lineCount = useRef(lines.length);
  const showNewest = useRef(false);

  /**
   * A new line goes on the end, where a full ticket hides it. Scrolling down to it is what tells
   * the person at the counter the tap landed. Only a line that wasn't there before: tapping + on
   * a line already on the ticket, or the same item twice, raises a quantity in place, and the
   * ticket would jump away from what they were looking at for nothing. The scroll waits on the
   * content size, since the new line has no height yet while the effect runs.
   */
  useEffect(() => {
    if (lines.length > lineCount.current) showNewest.current = true;
    lineCount.current = lines.length;
  }, [lines.length]);

  useEffect(() => {
    setPicked(null);
  }, [resetKey]);

  const delivery = type === 'DELIVERY';
  // A delivery's fee is set by the area the customer picks on their page, and the rider keeps it.
  const priced = lines.length ? priceTicket(lines) : null;
  const checkout = (): Checkout => emptyCheckout(type);

  return (
    <View style={styles.pane}>
      <View style={styles.head}>
        {editing ? (
          <View style={styles.titleRow}>
            <Text style={styles.title}>Changing order {editing.display_number}</Text>
            <Button label="Stop" kind="secondary" size="md" onPress={onStopEditing} />
          </View>
        ) : (
          // One row where the choices fit beside the number (a 10" tablet, or no dine-in);
          // otherwise the choices wrap underneath.
          <View style={styles.headRow}>
            <Text style={styles.title}>Order {number}</Text>
            <Segmented
              options={types.map((value) => ({ value, label: TYPE_LABELS[value] }))}
              value={type}
              onChange={setPicked}
            />
          </View>
        )}
      </View>

      <ScrollView
        ref={body}
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          if (!showNewest.current) return;
          showNewest.current = false;
          body.current?.scrollToEnd({ animated: true });
        }}
      >
        <TicketLines
          lines={lines}
          onLines={onLines}
          canChange={canChange}
          onChange={onChangeLine}
        />
      </ScrollView>

      {/* The total is on the Charge button; a total row above it would only say it twice. */}
      <View style={styles.foot}>
        {delivery && !editing && (
          <View style={styles.subRow}>
            <Text style={styles.subLabel}>Delivery</Text>
            <Text style={styles.subLabel}>Paid to the rider</Text>
          </View>
        )}
        {editing ? (
          <>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.total}>{cedis(priced?.total ?? 0)}</Text>
            </View>
            <Button
              label="Save changes"
              onPress={onSaveEdit}
              busy={busy}
              disabled={!lines.length}
            />
          </>
        ) : (
          <View style={styles.actions}>
            <Button
              label={priced ? `Charge ${cedis(priced.total)}` : 'Charge'}
              onPress={() => onCharge(checkout())}
              busy={busy}
              disabled={!lines.length}
              grow
            />
            {/* A delivery waits on the customer the moment it's saved: there's nothing to hold. */}
            {!delivery && (
              <Button
                label="Hold"
                kind="secondary"
                onPress={() => onHold(checkout())}
                disabled={!lines.length || busy}
              />
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  pane: {
    flex: 38,
    backgroundColor: colors.canvas,
    borderLeftWidth: 1,
    borderLeftColor: colors.line,
  },
  head: {
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    rowGap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  title: { fontFamily: font.semibold, fontSize: 18, color: colors.ink },
  body: { flex: 1 },
  bodyContent: {
    flexGrow: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
  foot: {
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: 12,
  },
  subRow: { flexDirection: 'row', justifyContent: 'space-between' },
  subLabel: { fontFamily: font.regular, fontSize: text.small, color: colors.muted },
  subValue: { fontFamily: font.mono, fontSize: text.small, color: colors.muted },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  totalLabel: { fontFamily: font.medium, fontSize: 15, color: colors.muted },
  total: { fontFamily: font.monoMedium, fontSize: text.total, color: colors.ink },
  actions: { flexDirection: 'row', gap: 10 },
}));
