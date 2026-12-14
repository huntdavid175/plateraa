import { app, ipcMain, safeStorage } from 'electron';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fromTheCounter } from './origin';

/**
 * What the tablet keeps in Android's secure store (the device token and its details), kept here
 * encrypted with Windows' own key for the signed-in Windows user (Electron's safeStorage, DPAPI).
 * The file holds each value encrypted, never in the clear.
 */

const KEY_NAME = /^brixx\.[a-z.-]+$/;

const file = () => path.join(app.getPath('userData'), 'secrets.json');

async function readAll(): Promise<Record<string, string>> {
  try {
    return JSON.parse(await readFile(file(), 'utf8')) as Record<string, string>;
  } catch {
    return {};
  }
}

/** Written to a spare file first, so a crash mid-write never leaves half a file. */
async function writeAll(values: Record<string, string>) {
  const spare = `${file()}.new`;
  await writeFile(spare, JSON.stringify(values), 'utf8');
  await rename(spare, file());
}

/** One change at a time, so two saves can't both read the old file and lose one of them. */
let tail: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const result = tail.then(task);
  tail = result.catch(() => undefined);
  return result;
}

async function encryptionReady() {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new Error("Windows can't encrypt Brixx's details for this user");
  }
}

export function handleSecrets() {
  ipcMain.handle('brixx:secret-get', (event, key: string) => {
    if (!fromTheCounter(event) || !KEY_NAME.test(key)) throw new Error('Refused');
    return serial(async () => {
      const stored = (await readAll())[key];
      if (!stored) return null;
      await encryptionReady();
      const { result } = await safeStorage.decryptStringAsync(Buffer.from(stored, 'base64'));
      return result;
    });
  });

  ipcMain.handle('brixx:secret-set', (event, key: string, value: string) => {
    if (!fromTheCounter(event) || !KEY_NAME.test(key) || typeof value !== 'string') {
      throw new Error('Refused');
    }
    return serial(async () => {
      await encryptionReady();
      const encrypted = await safeStorage.encryptStringAsync(value);
      await writeAll({ ...(await readAll()), [key]: encrypted.toString('base64') });
    });
  });

  ipcMain.handle('brixx:secret-delete', (event, key: string) => {
    if (!fromTheCounter(event) || !KEY_NAME.test(key)) throw new Error('Refused');
    return serial(async () => {
      const { [key]: _gone, ...rest } = await readAll();
      await writeAll(rest);
    });
  });
}
