import type { Row, SqlValue } from '../offline/sql';

/**
 * What the Windows app (`apps/desktop`) hands the counter as `window.brixxDesktop`: the few things
 * a web page can't do for itself. Its preload script makes it; this is the one description of it,
 * and both sides are typed against it.
 */
export interface DesktopBridge {
  /** Runs one statement on a SQLite file kept in the app's own folder, e.g. `brixx.sqlite`. */
  execute(
    file: string,
    sql: string,
    params: readonly SqlValue[],
  ): Promise<{ rows: Row[]; rowsAffected: number }>;
  close(file: string): Promise<void>;
  /** Kept encrypted with Windows' key for the signed-in Windows user. */
  getSecret(key: string): Promise<string | null>;
  setSecret(key: string, value: string): Promise<void>;
  deleteSecret(key: string): Promise<void>;
  /** The API as the counter reaches it: through the app itself, which passes each call on. */
  apiUrl: string;
  /** Which Windows it runs on, e.g. "Windows 10.0.26300". */
  platform: string;
  /** The Windows app's own version. */
  appVersion: string;
}

/** The Windows app's bridge, or null in a plain browser. */
export function desktop(): DesktopBridge | null {
  return (globalThis as { brixxDesktop?: DesktopBridge }).brixxDesktop ?? null;
}

/** The bridge, for what can't work without it (the database, the saved tablet details). */
export function requireDesktop(): DesktopBridge {
  const bridge = desktop();
  if (!bridge) throw new Error('Brixx runs on the web only inside its Windows app.');
  return bridge;
}
