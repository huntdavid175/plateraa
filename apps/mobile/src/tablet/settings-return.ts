/**
 * Switching between light and dark draws every screen afresh (app/_layout.tsx), which takes the
 * tablet back to the counter. When the switch is made in Settings, Settings notes which section
 * it was on, and the counter opens it again as it comes back.
 */
let section: string | null = null;

export const returnToSettings = (at: string) => {
  section = at;
};

/** Settings is open again (or was never closed): nothing to bring back. */
export const forgetSettingsReturn = () => {
  section = null;
};

/** The section to open again, once. */
export function takeSettingsReturn(): string | null {
  const at = section;
  section = null;
  return at;
}
