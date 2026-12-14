import type { DesktopBridge } from '../../mobile/src/desktop/bridge';
import type { Bridge } from './preload';

/**
 * Typecheck only (left out of the build): what the preload hands the page must be what the
 * counter expects. If this stops compiling, one side changed without the other.
 */
export const bridgeMatches = (bridge: Bridge): DesktopBridge => bridge;
