import Constants from 'expo-constants';
import { desktop } from '../desktop/bridge';

/** The Windows app's twin of `device-info.ts`: the Windows version and the app's own version. */
export const devicePlatform = (): string => desktop()?.platform ?? 'web';

export const appVersion = (): string | undefined =>
  desktop()?.appVersion ?? Constants.expoConfig?.version;
