/**
 * Compatibility entry point for hosts that auto-detect `server/index.ts`.
 *
 * The application runtime lives in `_core/index.ts`. Keeping this tiny
 * launcher prevents a deployment platform from silently starting the obsolete
 * static-only server while the package scripts use the current runtime.
 */
import "./_core/index";
