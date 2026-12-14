import { app, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';

/** Where the counter is served from inside the app (see protocol.ts). */
export const APP_ORIGIN = 'app://brixx';

/**
 * While developing, the counter can come from Metro instead (`BRIXX_DEV_SERVER`, e.g.
 * http://localhost:8081), so a change shows without packaging the app. Never in the installed app.
 */
export const DEV_SERVER = app.isPackaged ? null : (process.env.BRIXX_DEV_SERVER ?? null);

/**
 * Scheme and host. Not `URL.origin`: Node doesn't know `app:` is a standard scheme (Chromium
 * does, from registerScheme), so its origin there is always "null".
 */
function originOf(url: string): string | null {
  try {
    const { protocol, host } = new URL(url);
    return `${protocol}//${host}`;
  } catch {
    return null;
  }
}

const counterOrigins = new Set([APP_ORIGIN, ...(DEV_SERVER ? [originOf(DEV_SERVER)] : [])]);

/** Whether a page belongs to the counter rather than anywhere else. */
export function isCounterUrl(url: string): boolean {
  return counterOrigins.has(originOf(url));
}

/** Only the counter's own page may use the database and the saved details. */
export function fromTheCounter(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url;
  return !!url && isCounterUrl(url);
}
