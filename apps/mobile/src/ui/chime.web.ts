import { Asset } from 'expo-asset';
import newOrderSound from '../../assets/sounds/new-order.wav';

/**
 * The Windows app's twin of `chime.ts`: the same sound through the page's own audio. It plays at
 * Windows' volume; there's no music to dip as there is on the tablet.
 */

let sound: HTMLAudioElement | null = null;

function player(): HTMLAudioElement {
  sound ??= new Audio(Asset.fromModule(newOrderSound).uri);
  return sound;
}

/** Loads the sound up front, so the first order of the day rings as its note appears. */
export function warmUpChime() {
  player().load();
}

/** Rings the new-order chime from the start. */
export function chime() {
  const audio = player();
  audio.currentTime = 0;
  void audio
    .play()
    .catch((error: unknown) => console.warn('The order chime could not play', error));
}
