import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** What a tablet says about itself when it's registered. The Windows app has its own twin. */
export const devicePlatform = (): string => `${Platform.OS} ${Platform.Version}`;

export const appVersion = (): string | undefined => Constants.expoConfig?.version;
