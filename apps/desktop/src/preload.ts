import { contextBridge, ipcRenderer } from 'electron';

/**
 * Hands the counter `window.brixxDesktop` (`DesktopBridge` in apps/mobile/src/desktop/bridge.ts;
 * `bridge.check.ts` keeps the two in step). It runs sandboxed, so it can't load other files of
 * ours: the channel names are written out here and in the main process.
 */

const info = ipcRenderer.sendSync('brixx:info') as {
  apiUrl: string;
  platform: string;
  appVersion: string;
};

type SqlValue = string | number | null;

const bridge = {
  execute: (
    file: string,
    sql: string,
    params: readonly SqlValue[],
  ): Promise<{ rows: Record<string, SqlValue>[]; rowsAffected: number }> =>
    ipcRenderer.invoke('brixx:sql', file, sql, params),
  close: (file: string): Promise<void> => ipcRenderer.invoke('brixx:sql-close', file),
  getSecret: (key: string): Promise<string | null> => ipcRenderer.invoke('brixx:secret-get', key),
  setSecret: (key: string, value: string): Promise<void> =>
    ipcRenderer.invoke('brixx:secret-set', key, value),
  deleteSecret: (key: string): Promise<void> => ipcRenderer.invoke('brixx:secret-delete', key),
  apiUrl: info.apiUrl,
  platform: info.platform,
  appVersion: info.appVersion,
};

export type Bridge = typeof bridge;

contextBridge.exposeInMainWorld('brixxDesktop', bridge);
