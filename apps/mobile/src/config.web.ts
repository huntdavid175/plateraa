import { desktop } from './desktop/bridge';

/**
 * The Windows app's twin of `config.ts`. The counter calls the API through the app itself
 * (`apiUrl`), which passes each call on without a browser origin, as the tablet's are sent.
 */
export const API_URL =
  desktop()?.apiUrl ?? process.env.EXPO_PUBLIC_API_URL ?? 'https://plateraa-api.onrender.com';
