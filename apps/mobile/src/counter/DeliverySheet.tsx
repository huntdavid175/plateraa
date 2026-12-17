import { parseCedis, type Pesewas } from '@brixx/shared';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { problemText } from '../tablet/api';
import { useLocalQuery } from '../tablet/TabletProvider';
import { Button } from '../ui/Button';
import { Chip, Segmented } from '../ui/controls';
import { Field, Label } from '../ui/Field';
import { CloseButton, Overlay } from '../ui/Sheet';
import { cedis, colors, font, space, themedStyles } from '../ui/theme';
import type { DeliveryChange } from './actions';
import { plainAmount } from './amounts';
import type { QueueOrder } from './queue';

/** "Other": an area the vendor has no zone for, named by the customer, with a fee typed in. */
const OTHER = 'other';

/**
 * A customer-given delivery (17 Dec, user decision), changed at the counter: once the customer
 * has confirmed, their details are locked to them, so a change comes by phone and staff make it
 * here. Also where staff set the fee for an area the customer named under "Other", and confirm
 * the details for a customer who can't open the page. The fee is the rider's: it never changes
 * what the vendor collects.
 */
export function DeliverySheet({
  order,
  feeOnly,
  onSave,
  onClose,
}: {
  order: QueueOrder | null;
  /** Opened from "Set delivery fee": the fee first, the rest as the customer left it. */
  feeOnly?: boolean;
  onSave: (change: DeliveryChange) => Promise<void>;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const zones = useLocalQuery<{ id: string; name: string; fee: Pesewas }>(
    'SELECT id, name, fee FROM delivery_zones WHERE active = 1 ORDER BY position, name',
  );
  const [address, setAddress] = useState('');
  const [area, setArea] = useState<string | null>(null);
  const [otherArea, setOtherArea] = useState('');
  const [feeText, setFeeText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setAddress(order.delivery_address ?? '');
    setArea(order.delivery_zone_id ?? (order.delivery_area ? OTHER : null));
    setOtherArea(order.delivery_area ?? '');
    setFeeText(order.delivery_fee_pending ? '' : plainAmount(order.delivery_fee));
    setConfirm(false);
    setProblem(null);
  }, [order]);

  if (!order) return null;
  const waiting = order.delivery_details_status === 'WAITING';
  const fee = feeText.trim() ? parseCedis(feeText.trim()) : null;

  const save = async () => {
    setProblem(null);
    if (!address.trim()) return setProblem('Add the address, with a landmark for the rider');
    if (!area) return setProblem('Pick the area, or Other');
    if (area === OTHER && !otherArea.trim()) return setProblem('Name the area');
    if (fee === null) return setProblem('Type the delivery fee the rider collects');
    setBusy(true);
    try {
      await onSave({
        address: address.trim(),
        ...(area === OTHER ? { area: otherArea.trim() } : { zoneId: area }),
        fee,
        ...(waiting && confirm ? { confirm: true as const } : {}),
      });
    } catch (error) {
      setProblem(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Overlay
      visible
      onClose={onClose}
      width={Math.min(720, width - 48)}
      height={Math.min(640, height - 48)}
    >
      <View style={styles.sheet}>
        <View style={styles.head}>
          <Text style={styles.title}>
            {feeOnly ? 'Set the delivery fee' : 'Delivery details'} · {order.display_number}
          </Text>
          <CloseButton onPress={onClose} />
        </View>
        <ScrollView style={styles.grow} contentContainerStyle={styles.body}>
          <Text style={styles.note}>
            {feeOnly
              ? `The customer named their own area${order.delivery_area ? `, ${order.delivery_area}` : ''}. Type the fee the rider collects; it's shown to the customer on their page.`
              : waiting
                ? "The customer hasn't confirmed yet. Change anything they told you on the phone."
                : 'The customer confirmed these. Change them only after they call.'}
          </Text>
          <Field
            label="Address and directions"
            value={address}
            onChangeText={setAddress}
            placeholder="House no., street, landmark"
            maxLength={300}
          />
          <View style={styles.block}>
            <Label text="Area" />
            <View style={styles.chips}>
              {(zones ?? []).map((zone) => (
                <Chip
                  key={zone.id}
                  label={`${zone.name} · ${cedis(zone.fee)}`}
                  selected={area === zone.id}
                  onPress={() => {
                    setArea(zone.id);
                    setFeeText(plainAmount(zone.fee));
                  }}
                />
              ))}
              <Chip label="Other" selected={area === OTHER} onPress={() => setArea(OTHER)} />
            </View>
          </View>
          {area === OTHER && (
            <Field label="Area name" value={otherArea} onChangeText={setOtherArea} maxLength={80} />
          )}
          <Field
            label="Delivery fee the rider collects (GH₵)"
            value={feeText}
            onChangeText={setFeeText}
            keyboardType="decimal-pad"
            placeholder="0.00"
            mono
          />
          {waiting && (
            <View style={styles.block}>
              <Label text="Has the customer confirmed these on the phone?" />
              <Segmented
                options={[
                  { value: 'no', label: 'No, they’ll use the link' },
                  { value: 'yes', label: 'Yes, confirm for them' },
                ]}
                value={confirm ? 'yes' : 'no'}
                onChange={(answer) => setConfirm(answer === 'yes')}
              />
              {confirm && (
                <Text style={styles.note}>
                  {order.pay_on_collection === 1
                    ? 'It goes to the kitchen now.'
                    : 'They still pay for the food by the link before it goes to the kitchen.'}
                </Text>
              )}
            </View>
          )}
          {problem && <Text style={styles.problem}>{problem}</Text>}
        </ScrollView>
        <View style={styles.actions}>
          <Button label="Cancel" kind="secondary" onPress={onClose} disabled={busy} />
          <Button label="Save" onPress={() => void save()} busy={busy} grow />
        </View>
      </View>
    </Overlay>
  );
}

const styles = themedStyles(() => ({
  sheet: { flex: 1, padding: 28, gap: 16 },
  grow: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: font.semibold, fontSize: 20, color: colors.ink },
  body: { gap: 16, paddingBottom: space.sm },
  note: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.muted },
  block: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  problem: { fontFamily: font.medium, fontSize: 15, color: colors.redInk },
  actions: { flexDirection: 'row', gap: space.sm },
}));
