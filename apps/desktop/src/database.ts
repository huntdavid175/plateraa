import { app, ipcMain } from 'electron';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fromTheCounter } from './origin';

/**
 * The counter's SQLite files, held here in the main process with Node's built-in SQLite (the one
 * the tablet's tests use) and kept in the app's folder under the Windows user's AppData. The page
 * sends one statement at a time; `Database` in the counter's code keeps them in order.
 */

const FILE_NAME = /^[a-z0-9-]+\.sqlite$/;
const open = new Map<string, DatabaseSync>();

function database(file: string): DatabaseSync {
  if (!FILE_NAME.test(file)) throw new Error(`Not a database name: ${file}`);
  let db = open.get(file);
  if (!db) {
    db = new DatabaseSync(path.join(app.getPath('userData'), file));
    db.exec('PRAGMA journal_mode = WAL');
    open.set(file, db);
  }
  return db;
}

function isValue(value: unknown): value is SQLInputValue {
  return value === null || typeof value === 'string' || typeof value === 'number';
}

export function handleDatabase() {
  ipcMain.handle('brixx:sql', (event, file: string, sql: string, params: unknown[]) => {
    if (!fromTheCounter(event)) throw new Error('Refused: not the counter');
    if (typeof sql !== 'string' || !Array.isArray(params) || !params.every(isValue)) {
      throw new Error('Refused: not a statement');
    }
    const statement = database(file).prepare(sql);
    if (statement.columns().length > 0) {
      return { rows: statement.all(...params).map((row) => ({ ...row })), rowsAffected: 0 };
    }
    const { changes } = statement.run(...params);
    return { rows: [], rowsAffected: Number(changes) };
  });

  ipcMain.handle('brixx:sql-close', (event, file: string) => {
    if (!fromTheCounter(event)) throw new Error('Refused: not the counter');
    open.get(file)?.close();
    open.delete(file);
  });

  app.on('will-quit', () => {
    for (const db of open.values()) db.close();
    open.clear();
  });
}
