import type { OrderSource } from '@brixx/shared';
import { Image, View } from 'react-native';
import boltFoodLogo from '../../assets/platforms/bolt-food.png';
import chowdeckLogo from '../../assets/platforms/chowdeck.png';
import menufinderLogo from '../../assets/platforms/menufinder.png';
import rynoLogo from '../../assets/platforms/ryno.png';
import { CounterIcon, OnlineIcon } from '../ui/icons';
import { isFromOutside } from './incoming';
import { colors, radii, themedStyles } from '../ui/theme';

const LOGOS: Partial<Record<OrderSource, number>> = {
  BOLT_FOOD: boltFoodLogo,
  CHOWDECK: chowdeckLogo,
  MENUFINDER: menufinderLogo,
  RYNO: rynoLogo,
};

const NAMES: Record<OrderSource, string> = {
  POS: 'Taken at the counter',
  PHONE: 'Taken at the counter',
  OTHER: 'Taken at the counter',
  STOREFRONT: 'Online store',
  BOLT_FOOD: 'Bolt Food',
  CHOWDECK: 'Chowdeck',
  MENUFINDER: 'Menufinder',
  RYNO: 'Ryno',
};

/** A delivery app or the online store: an order that didn't start at the counter. */
export const isFromElsewhere = (source: OrderSource) => isFromOutside(source);

/** Where an order came from, in words, for screen readers. */
export const sourceName = (source: OrderSource) => NAMES[source];

/** The icons are drawn at 22 dp; on a small mark they shrink to keep a margin round them. */
const ICON = 22;

/**
 * Where an order came from, as a square tile: the delivery apps' own logos, a globe for
 * the online store, and the Counter tab's grid for an order taken in-house.
 */
export function SourceMark({ source, size }: { source: OrderSource; size: number }) {
  const box = { width: size, height: size, borderRadius: size < 28 ? radii.sm : radii.md };
  const glyph = { transform: [{ scale: Math.min(1, (size * 0.6) / ICON) }] };
  const logo = LOGOS[source];
  if (logo) {
    return <Image source={logo} style={[styles.tile, box]} accessibilityLabel={NAMES[source]} />;
  }
  const web = source === 'STOREFRONT';
  return (
    <View
      style={[styles.tile, box, web ? styles.web : styles.house]}
      accessible
      accessibilityLabel={NAMES[source]}
    >
      <View style={glyph}>
        {web ? <OnlineIcon color={colors.webInk} /> : <CounterIcon color={colors.muted} />}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  tile: { alignItems: 'center', justifyContent: 'center' },
  web: { backgroundColor: colors.webBg },
  house: { backgroundColor: colors.tile },
}));
