import type { OrderSource } from '@brixx/shared';
import { Image, View } from 'react-native';
import boltFoodLogo from '../../assets/platforms/bolt-food.png';
import chowdeckLogo from '../../assets/platforms/chowdeck.png';
import { CounterIcon, OnlineIcon } from '../ui/icons';
import { colors, radii, themedStyles } from '../ui/theme';

const LOGOS: Partial<Record<OrderSource, number>> = {
  BOLT_FOOD: boltFoodLogo,
  CHOWDECK: chowdeckLogo,
};

const NAMES: Record<OrderSource, string> = {
  POS: 'Taken at the counter',
  PHONE: 'Taken at the counter',
  OTHER: 'Taken at the counter',
  STOREFRONT: 'Online store',
  BOLT_FOOD: 'Bolt Food',
  CHOWDECK: 'Chowdeck',
};

/**
 * Where an order came from, as a square tile: Bolt Food's and Chowdeck's own logos, a globe for
 * the online store, and the Counter tab's grid for an order taken in-house.
 */
export function SourceMark({ source, size }: { source: OrderSource; size: number }) {
  const box = { width: size, height: size };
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
      {web ? <OnlineIcon color={colors.webInk} /> : <CounterIcon color={colors.muted} />}
    </View>
  );
}

const styles = themedStyles(() => ({
  tile: { borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  web: { backgroundColor: colors.webBg },
  house: { backgroundColor: colors.tile },
}));
