import type { ReactNode } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Field, Label, PhoneField } from '../ui/Field';
import {
  BanknoteIcon,
  LinkIcon,
  MessageIcon,
  PersonIcon,
  PhoneIcon,
  PinIcon,
  Tick,
} from '../ui/icons';
import { usePressScale } from '../ui/press';
import { colors, font, radii, space, themedStyles } from '../ui/theme';
import { DELIVERY_NOTE } from './words';

/** How a delivery's customer pays: by the link now, or the rider in cash. */
export type DeliveryPay = 'link' | 'cod';

/**
 * The delivery part of the payment sheet (17 Dec, user request): how the customer pays, what
 * they'll do once the text reaches them, and who it goes to. Only the number is needed: the
 * customer picks their area and confirms the address on their own page.
 */
export function DeliveryCheckout({
  pay,
  onPay,
  phone,
  onPhone,
  name,
  onName,
  knownName,
  address,
  onAddress,
}: {
  pay: DeliveryPay;
  onPay: (pay: DeliveryPay) => void;
  phone: string;
  onPhone: (value: string) => void;
  name: string;
  onName: (value: string) => void;
  knownName: string | null | undefined;
  address: string;
  onAddress: (value: string) => void;
}) {
  const ink = colors.ink;
  return (
    <View style={styles.form}>
      <View style={styles.ways} accessibilityRole="radiogroup">
        <PayWay
          icon={<LinkIcon color={ink} />}
          title="Payment link"
          detail="Pays now by MoMo"
          selected={pay === 'link'}
          onPress={() => onPay('link')}
        />
        <PayWay
          icon={<BanknoteIcon color={ink} />}
          title="Cash on delivery"
          detail="Pays the rider in cash"
          selected={pay === 'cod'}
          onPress={() => onPay('cod')}
        />
      </View>

      <View style={styles.route}>
        <Label text="What the customer does" />
        <View style={styles.steps}>
          <Step icon={<MessageIcon color={ink} />} words="Gets a text with a link" />
          <Step icon={<PinIcon color={ink} />} words="Confirms the address and picks the area" />
          {pay === 'link' ? (
            <Step
              icon={<PhoneIcon color={ink} />}
              words="Pays by MoMo, then the kitchen starts"
              last
            />
          ) : (
            <Step
              icon={<Tick color={ink} size={11} />}
              words="Confirms the order, then the kitchen starts"
              last
            />
          )}
        </View>
      </View>

      <View style={styles.who}>
        <View style={styles.pair}>
          <View style={styles.half}>
            <PhoneField
              label="Customer phone"
              required
              value={phone}
              onChangeText={onPhone}
              icon={<PhoneIcon color={colors.muted} />}
            />
          </View>
          <View style={styles.half}>
            <Field
              label="Name"
              optional
              value={name}
              onChangeText={onName}
              placeholder={knownName ?? 'Who it’s for'}
              autoCapitalize="words"
              icon={<PersonIcon color={colors.muted} />}
            />
          </View>
        </View>
        {knownName ? <Text style={styles.known}>Known customer: {knownName}</Text> : null}
        <View style={styles.address}>
          <Field
            label="Delivery address"
            optional
            value={address}
            onChangeText={onAddress}
            placeholder="House no., street, landmark"
            multiline
            numberOfLines={2}
            style={styles.addressBox}
            icon={<PinIcon color={colors.muted} />}
          />
          <Text style={styles.hint}>{DELIVERY_NOTE}</Text>
        </View>
      </View>
    </View>
  );
}

/** One way to pay, as a tile that's picked like a radio button. */
function PayWay({
  icon,
  title,
  detail,
  selected,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
}) {
  const press = usePressScale();
  return (
    <Animated.View style={[styles.grow, press.style]}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${title}. ${detail}`}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [
          styles.way,
          selected && styles.wayOn,
          pressed && !selected && styles.wayPressed,
        ]}
      >
        <View style={[styles.wayIcon, selected && styles.wayIconOn]}>{icon}</View>
        <View style={styles.grow}>
          <Text style={styles.wayTitle}>{title}</Text>
          <Text style={styles.wayDetail}>{detail}</Text>
        </View>
        <View style={[styles.radio, selected && styles.radioOn]}>
          {selected && <View style={styles.radioDot} />}
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** A stop on the customer's way: its mark, a line on to the next, and what they do there. */
function Step({ icon, words, last = false }: { icon: ReactNode; words: string; last?: boolean }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepTop}>
        <View style={styles.stepIcon}>{icon}</View>
        {!last && <View style={styles.stepLine} />}
      </View>
      <Text style={styles.stepWords}>{words}</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  form: { gap: 20 },
  grow: { flex: 1 },
  ways: { flexDirection: 'row', gap: 12 },
  way: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  // A thicker ring when picked, without the tile moving: the padding gives back the half pixel.
  wayOn: {
    borderWidth: 2,
    paddingHorizontal: 13.5,
    paddingVertical: 11.5,
    borderColor: colors.brand,
    backgroundColor: colors.brandTint,
  },
  wayPressed: { backgroundColor: colors.tilePressed },
  wayIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.track,
  },
  wayIconOn: { backgroundColor: colors.canvas },
  wayTitle: { fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  wayDetail: { fontFamily: font.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.disabled,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.brand, backgroundColor: colors.brand },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.onBrand },
  route: {
    gap: 12,
    padding: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.ground,
  },
  steps: { flexDirection: 'row' },
  step: { flex: 1, gap: 8 },
  stepTop: { flexDirection: 'row', alignItems: 'center' },
  stepIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
  },
  stepLine: {
    flex: 1,
    height: 1.5,
    marginHorizontal: space.sm,
    borderRadius: 1,
    backgroundColor: colors.line,
  },
  stepWords: {
    paddingRight: 12,
    fontFamily: font.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text2,
  },
  who: { gap: 16 },
  pair: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  known: { fontFamily: font.medium, fontSize: 14, color: colors.goodInk, marginTop: -8 },
  address: { gap: 6 },
  addressBox: { minHeight: 68, paddingTop: 13, paddingBottom: 10, textAlignVertical: 'top' },
  hint: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
}));
