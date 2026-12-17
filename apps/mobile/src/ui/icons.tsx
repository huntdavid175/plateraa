import { StyleSheet, View } from 'react-native';

/**
 * The nav bar's icons, drawn from plain Views: no icon font and no SVG library, so there's
 * nothing new to build into the app. Each one is 22 × 22 and takes the colour to draw it in.
 */
export type IconProps = { color: string };

/** The counter: the menu's grid of tiles. */
export function CounterIcon({ color }: IconProps) {
  return (
    <View style={[styles.box, styles.grid]}>
      {[0, 1, 2, 3].map((corner) => (
        <View key={corner} style={[styles.cell, { borderColor: color }]} />
      ))}
    </View>
  );
}

/** Orders: a list of tickets. */
export function OrdersIcon({ color }: IconProps) {
  return (
    <View style={[styles.box, styles.rows]}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <View style={[styles.rule, { backgroundColor: color }]} />
        </View>
      ))}
    </View>
  );
}

/** The kitchen: a serving dome. */
export function KitchenIcon({ color }: IconProps) {
  return (
    <View style={[styles.box, styles.cloche]}>
      <View style={[styles.knob, { backgroundColor: color }]} />
      <View style={[styles.dome, { borderColor: color }]} />
      <View style={[styles.base, { backgroundColor: color }]} />
    </View>
  );
}

/** The drawer: the cash till, with its handle. */
export function DrawerIcon({ color }: IconProps) {
  return (
    <View style={styles.box}>
      <View style={[styles.till, { borderColor: color }]}>
        <View style={[styles.split, { backgroundColor: color }]} />
        <View style={[styles.handle, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** Stock: a price tag. */
export function StockIcon({ color }: IconProps) {
  return (
    <View style={styles.box}>
      <View style={[styles.tag, { borderColor: color }]}>
        <View style={[styles.hole, { borderColor: color }]} />
      </View>
    </View>
  );
}

/** The online store: a globe. */
export function OnlineIcon({ color }: IconProps) {
  return (
    <View style={styles.box}>
      <View style={[styles.globe, { borderColor: color }]}>
        <View style={[styles.meridian, { borderColor: color }]} />
        <View style={[styles.equator, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** More: the menu of everything else. */
export function MoreIcon({ color }: IconProps) {
  return (
    <View style={[styles.box, styles.stack]}>
      {[0, 1, 2].map((line) => (
        <View key={line} style={[styles.bar, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

/**
 * Small icons, 14 × 14, that sit in a line of words: how an order is handed over, and what it
 * costs. Drawn the same way as the nav bar's, in a thinner line.
 */

/** Pickup: a bag with its handle. */
export function PickupIcon({ color }: IconProps) {
  return (
    <View style={[small.box, small.bottom]}>
      <View style={[small.handle, { borderColor: color }]} />
      <View style={[small.bag, { borderColor: color }]} />
    </View>
  );
}

/** Delivery: a scooter, two wheels under a deck, the stem and handlebar at the front. */
export function DeliveryIcon({ color }: IconProps) {
  return (
    <View style={small.box}>
      <View style={[small.bar, { backgroundColor: color }]} />
      <View style={[small.stem, { backgroundColor: color }]} />
      <View style={[small.deck, { backgroundColor: color }]} />
      <View style={[small.wheel, small.wheelBack, { borderColor: color }]} />
      <View style={[small.wheel, small.wheelFront, { borderColor: color }]} />
    </View>
  );
}

/** Dine-in: a fork and a knife. */
export function DineInIcon({ color }: IconProps) {
  return (
    <View style={[small.box, small.cutlery]}>
      <View style={small.fork}>
        <View style={small.tines}>
          {[0, 1, 2].map((tine) => (
            <View key={tine} style={[small.tine, { backgroundColor: color }]} />
          ))}
        </View>
        <View style={[small.neck, { backgroundColor: color }]} />
        <View style={[small.shaft, { backgroundColor: color }]} />
      </View>
      <View style={small.fork}>
        <View style={[small.blade, { backgroundColor: color }]} />
        <View style={[small.shaft, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** Money: a banknote. */
export function CashIcon({ color }: IconProps) {
  return (
    <View style={small.box}>
      <View style={[small.note, { borderColor: color }]}>
        <View style={[small.coin, { borderColor: color }]} />
      </View>
    </View>
  );
}

/**
 * Status marks for the Stock tab (16 Dec): a filled circle with a tick (on sale) or a bar (sold
 * out), drawn in `color` with the mark cut out in `on`. `size` is the circle's width.
 */
export function CheckCircleIcon({
  color,
  on,
  size = 20,
}: IconProps & { on: string; size?: number }) {
  return (
    <View
      style={[
        marks.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
      ]}
    >
      <Tick color={on} size={size * 0.5} />
    </View>
  );
}

export function MinusCircleIcon({
  color,
  on,
  size = 20,
}: IconProps & { on: string; size?: number }) {
  return (
    <View
      style={[
        marks.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
      ]}
    >
      <View style={[marks.bar, { width: size * 0.5, backgroundColor: on }]} />
    </View>
  );
}

/** A tick, `size` wide, for checkboxes and the circle above. */
export function Tick({ color, size = 12 }: IconProps & { size?: number }) {
  return (
    <View
      style={[
        marks.tick,
        {
          width: size,
          height: size * 0.55,
          borderColor: color,
          borderLeftWidth: Math.max(2, size / 6),
          borderBottomWidth: Math.max(2, size / 6),
        },
      ]}
    />
  );
}

/** Search: a lens with its handle, 22 × 22. */
export function SearchIcon({ color }: IconProps) {
  return (
    <View style={styles.box}>
      <View style={[marks.lens, { borderColor: color }]} />
      <View style={[marks.lensHandle, { backgroundColor: color }]} />
    </View>
  );
}

/** Settings: a gear, drawn in `color` with its hole in `on` (the ground behind it). 22 × 22. */
export function GearIcon({ color, on }: IconProps & { on: string }) {
  return (
    <View style={styles.box}>
      {[0, 45, 90, 135].map((angle) => (
        <View
          key={angle}
          style={[marks.tooth, { backgroundColor: color, transform: [{ rotate: `${angle}deg` }] }]}
        />
      ))}
      <View style={[marks.wheel, { backgroundColor: color }]} />
      <View style={[marks.axle, { backgroundColor: on }]} />
    </View>
  );
}

/** Close: a cross, 22 × 22. */
export function CloseIcon({ color }: IconProps) {
  return (
    <View style={styles.box}>
      <View style={[marks.cross, { backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
      <View style={[marks.cross, { backgroundColor: color, transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

/** Sales: three rising bars, 18 × 18. */
export function ChartIcon({ color }: IconProps) {
  return (
    <View style={marks.chart}>
      {[7, 12, 17].map((height) => (
        <View key={height} style={[marks.chartBar, { height, backgroundColor: color }]} />
      ))}
    </View>
  );
}

/*
 * Field and step marks (17 Dec, the delivery part of the payment sheet), 18 × 18, drawn in the
 * same 1.8 stroke so they sit together: a phone, a person, a map pin, a link, a text message and
 * a banknote.
 */

/** A mobile phone, for a customer's number. */
export function PhoneIcon({ color }: IconProps) {
  return (
    <View style={field.box}>
      <View style={[field.handset, { borderColor: color }]}>
        <View style={[field.speaker, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** A person: a head over shoulders, for a name. */
export function PersonIcon({ color }: IconProps) {
  return (
    <View style={[field.box, field.person]}>
      <View style={[field.head, { borderColor: color }]} />
      <View style={[field.shoulders, { borderColor: color }]} />
    </View>
  );
}

/** A map pin, for an address or an area. */
export function PinIcon({ color }: IconProps) {
  return (
    <View style={field.box}>
      <View style={[field.pin, { borderColor: color }]}>
        <View style={[field.pinDot, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** Two links of a chain, for a payment link. */
export function LinkIcon({ color }: IconProps) {
  return (
    <View style={field.box}>
      <View style={[field.link, field.linkUpper, { borderColor: color }]} />
      <View style={[field.link, field.linkLower, { borderColor: color }]} />
    </View>
  );
}

/** A text message: a speech bubble with two lines in it. */
export function MessageIcon({ color }: IconProps) {
  return (
    <View style={field.box}>
      <View style={[field.bubble, { borderColor: color }]}>
        <View style={[field.line, { width: 8, backgroundColor: color }]} />
        <View style={[field.line, { width: 5, backgroundColor: color }]} />
      </View>
      <View style={[field.tail, { borderTopColor: color }]} />
    </View>
  );
}

/** A banknote, for cash on delivery. */
export function BanknoteIcon({ color }: IconProps) {
  return (
    <View style={field.box}>
      <View style={[field.note, { borderColor: color }]}>
        <View style={[field.coin, { borderColor: color }]} />
      </View>
    </View>
  );
}

const STROKE = 1.8;

const field = StyleSheet.create({
  box: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  handset: {
    width: 11,
    height: 17,
    borderWidth: STROKE,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 1.5,
  },
  speaker: { width: 3, height: 1.5, borderRadius: 1 },
  person: { justifyContent: 'flex-end', gap: 1.5 },
  head: { width: 7, height: 7, borderRadius: 3.5, borderWidth: STROKE },
  shoulders: {
    width: 14,
    height: 7,
    borderWidth: STROKE,
    borderBottomWidth: 0,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
  },
  pin: {
    width: 12,
    height: 12,
    marginTop: -3,
    borderWidth: STROKE,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 1,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
  },
  pinDot: { width: 3.5, height: 3.5, borderRadius: 2 },
  note: {
    width: 18,
    height: 12,
    borderWidth: STROKE,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coin: { width: 5, height: 5, borderRadius: 2.5, borderWidth: 1.5 },
  link: {
    position: 'absolute',
    width: 10,
    height: 6,
    borderWidth: STROKE,
    borderRadius: 3,
    transform: [{ rotate: '-45deg' }],
  },
  linkUpper: { top: 3, right: 1 },
  linkLower: { bottom: 3, left: 1 },
  bubble: {
    position: 'absolute',
    top: 1,
    width: 17,
    height: 12,
    borderWidth: STROKE,
    borderRadius: 3,
    justifyContent: 'center',
    paddingLeft: 2.5,
    gap: 1.5,
  },
  line: { height: 1.5, borderRadius: 1 },
  tail: {
    position: 'absolute',
    bottom: 1,
    left: 4,
    width: 0,
    height: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderRightColor: 'transparent',
  },
});

const marks = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  bar: { height: 2.5, borderRadius: 1 },
  tick: { transform: [{ translateY: -1 }, { rotate: '-45deg' }] },
  lens: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  tooth: { position: 'absolute', width: 5, height: 21, borderRadius: 1 },
  wheel: { position: 'absolute', width: 16, height: 16, borderRadius: 8 },
  axle: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
  cross: { position: 'absolute', width: 22, height: 2.5, borderRadius: 1 },
  chart: { width: 18, height: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 2.5 },
  chartBar: { width: 4, borderRadius: 1 },
  lensHandle: {
    position: 'absolute',
    right: 2,
    bottom: 4,
    width: 7,
    height: 2.5,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
});

const small = StyleSheet.create({
  box: { width: 14, height: 14, alignItems: 'center', justifyContent: 'center' },
  bottom: { justifyContent: 'flex-end' },
  handle: {
    width: 6,
    height: 4,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  bag: { width: 12, height: 9, borderWidth: 1.5, borderRadius: 2 },
  bar: { position: 'absolute', top: 1, right: 1, width: 4, height: 1.5, borderRadius: 1 },
  stem: { position: 'absolute', top: 1, right: 2, width: 1.5, height: 9, borderRadius: 1 },
  deck: { position: 'absolute', bottom: 4, left: 2, width: 10, height: 1.5, borderRadius: 1 },
  wheel: {
    position: 'absolute',
    bottom: 0,
    width: 5,
    height: 5,
    borderRadius: 3,
    borderWidth: 1.5,
  },
  wheelBack: { left: 0 },
  wheelFront: { right: 0 },
  cutlery: { flexDirection: 'row', gap: 3 },
  fork: { alignItems: 'center', height: 13 },
  tines: { flexDirection: 'row', gap: 1 },
  tine: { width: 1.2, height: 4 },
  neck: { width: 5, height: 1.5 },
  blade: { width: 3, height: 6, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  shaft: { flex: 1, width: 1.5, borderRadius: 1 },
  note: {
    width: 14,
    height: 9,
    borderWidth: 1.5,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coin: { width: 4, height: 4, borderRadius: 2, borderWidth: 1.2 },
});

const styles = StyleSheet.create({
  box: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: { width: 8, height: 8, borderWidth: 2, borderRadius: 2 },
  rows: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  rule: { width: 12, height: 2, borderRadius: 1 },
  cloche: { justifyContent: 'flex-end' },
  knob: { width: 4, height: 4, borderRadius: 2 },
  dome: {
    width: 20,
    height: 10,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  base: { width: 22, height: 2, borderRadius: 1, marginTop: 2 },
  till: {
    width: 20,
    height: 15,
    borderWidth: 2,
    borderRadius: 3,
    alignItems: 'center',
  },
  split: { alignSelf: 'stretch', height: 2 },
  handle: { width: 6, height: 2, borderRadius: 1, marginTop: 3 },
  tag: {
    width: 15,
    height: 15,
    borderWidth: 2,
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
  },
  hole: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 5,
    height: 5,
    borderRadius: 3,
    borderWidth: 2,
  },
  globe: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meridian: {
    position: 'absolute',
    top: -2,
    width: 9,
    height: 20,
    borderWidth: 2,
    borderRadius: 5,
  },
  equator: { width: 16, height: 2 },
  stack: { gap: 4 },
  bar: { width: 18, height: 2, borderRadius: 1 },
});
