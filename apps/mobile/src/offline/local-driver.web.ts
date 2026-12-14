import { requireDesktop } from '../desktop/bridge';
import type { SqlDriver } from './sql';

/**
 * A SQLite file in the Windows app's folder. The app's main process holds the file (Node's
 * built-in SQLite, as in the tests) and runs each statement it's sent.
 */
export function localDriver(file = 'brixx.sqlite'): SqlDriver {
  const bridge = requireDesktop();
  return {
    execute: (sql, params = []) => bridge.execute(file, sql, params),
    close: () => void bridge.close(file),
  };
}
