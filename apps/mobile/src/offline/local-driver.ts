import { opSqliteDriver } from './op-sqlite';
import type { SqlDriver } from './sql';

/**
 * A SQLite file on this device: op-sqlite on the tablet. The Windows app has its own
 * (`local-driver.web.ts`), which Metro picks for the web build.
 */
export function localDriver(file = 'brixx.sqlite'): SqlDriver {
  return opSqliteDriver(file);
}
