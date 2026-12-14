import { requireDesktop } from '../desktop/bridge';
import type { DeviceCredentials } from './credentials';

export type { DeviceCredentials } from './credentials';

/** The Windows app's twin of `credentials.ts`: kept encrypted with Windows' key for this user. */

const KEY = 'brixx.device';

export async function loadCredentials(): Promise<DeviceCredentials | null> {
  const stored = await requireDesktop().getSecret(KEY);
  return stored ? (JSON.parse(stored) as DeviceCredentials) : null;
}

export function saveCredentials(credentials: DeviceCredentials): Promise<void> {
  return requireDesktop().setSecret(KEY, JSON.stringify(credentials));
}

export function forgetCredentials(): Promise<void> {
  return requireDesktop().deleteSecret(KEY);
}
