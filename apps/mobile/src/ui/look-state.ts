import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { getScheme, type Scheme } from './theme';

const kept = new Map<string, { value: unknown; scheme: Scheme }>();

/**
 * `useState` that lives through a change of look. Switching between light and dark draws each
 * open screen afresh where it stands (`screenLayout` in app/_layout.tsx), which would otherwise
 * start it over: the counter back on its first tab, the order being typed in gone. A screen
 * drawn afresh in a new look picks up where it was; one that opens again in the same look (after
 * a lock and unlock, say) starts afresh as usual. `key` names the value, once in the app.
 */
export function useLookState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const saved = kept.get(key);
    return saved && saved.scheme !== getScheme() ? (saved.value as T) : initial;
  });
  useEffect(() => {
    kept.set(key, { value, scheme: getScheme() });
  }, [key, value]);
  return [value, setValue];
}
