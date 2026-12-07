/**
 * Reliability telemetry for the crashless / ANR-free bar.
 *
 * Installs a global JS-error handler that records a privacy-safe `js_error`
 * event (error NAME + a hash of the message + screen — never the raw message or
 * stack, which can carry user content) and then **delegates to the previous
 * handler**. It never swallows a fatal and never changes crash behaviour; if
 * anything here throws it is caught, so the telemetry can never itself crash or
 * ANR the app.
 */
import { emitEvent } from './eventBus';

/** Tiny FNV-1a hash → a stable code location id without storing the message. */
export function codeHash(input: string | undefined): string {
  let h = 0x811c9dc5;
  const s = input ?? '';
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

type GlobalErrorHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = {
  getGlobalHandler?: () => GlobalErrorHandler | undefined;
  setGlobalHandler?: (handler: GlobalErrorHandler) => void;
};

let installed = false;

export function installReliabilityHandlers(): void {
  if (installed) return;
  installed = true;
  try {
    const errorUtils = (globalThis as unknown as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
    if (!errorUtils?.setGlobalHandler) return;
    const prior = errorUtils.getGlobalHandler?.();
    errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      try {
        const err = error as { name?: string; message?: string } | undefined;
        void emitEvent('js_error', {
          params: {
            name: (err?.name ?? 'Error').slice(0, 64),
            code_hash: codeHash(err?.message),
          },
        });
      } catch {
        // Telemetry must never block the crash path.
      }
      // NEVER swallow: hand the error to the handler that was already installed.
      if (prior) prior(error, isFatal);
    });
  } catch {
    // Installing reliability must never itself crash the app.
  }
}

/** Test seam. */
export function __resetReliability(): void {
  installed = false;
}
