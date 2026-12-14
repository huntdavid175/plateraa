import { setScheme, type Scheme } from './theme';

/** The Windows app's twin of `appearance.ts`: the look isn't secret, so the page keeps it. */

const KEY = 'brixx.appearance';

export function loadAppearance() {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'dark' || stored === 'light') setScheme(stored);
  } catch (error) {
    console.warn('Reading the saved look failed', error);
  }
}

export function saveAppearance(scheme: Scheme) {
  setScheme(scheme);
  try {
    localStorage.setItem(KEY, scheme);
  } catch (error) {
    console.warn('Saving the look failed', error);
  }
}
