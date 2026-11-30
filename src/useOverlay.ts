import { useCallback, useEffect, useRef, useState } from "react";
import type { Failure } from "./i18n/errors";
import {
  getSettings,
  onOverlaySettings,
  resetOverlayPosition,
  setOverlay,
  type OverlayPatch,
  type OverlaySettings,
} from "./lib/api";

export interface UseOverlay {
  /** `null` until loaded. */
  overlay: OverlaySettings | null;
  /** Changes the overlay at once (shown at once here, applied by the core right after). */
  update: (patch: OverlayPatch) => void;
  resetPosition: () => void;
  error: Failure | null;
}

/**
 * The captions overlay settings, kept in sync with the core (the tray, a shortcut or the other
 * screen may change them). Changes apply at once; quick ones in a row (a slider being dragged)
 * are sent one at a time, the latest merged into the next request.
 */
export function useOverlay(): UseOverlay {
  const [overlay, setState] = useState<OverlaySettings | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  const sending = useRef(false);
  const pending = useRef<OverlayPatch | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    getSettings()
      .then((settings) => {
        if (mounted.current) setState((current) => current ?? settings.overlay);
      })
      .catch((reason: unknown) => {
        if (mounted.current) setError({ key: "overlay.loadError", reason });
      });
    const subscription = onOverlaySettings((next) => {
      // A change of ours still being sent wins over an older echo.
      if (mounted.current && !sending.current) setState(next);
    }).catch(() => null);
    return () => {
      mounted.current = false;
      void subscription.then((unlisten) => unlisten?.());
    };
  }, []);

  const flush = useCallback(async () => {
    sending.current = true;
    while (pending.current) {
      const patch = pending.current;
      pending.current = null;
      try {
        const saved = await setOverlay(patch);
        if (mounted.current && !pending.current) setState(saved);
      } catch (reason: unknown) {
        if (!mounted.current) break;
        setError({ key: "overlay.saveError", reason });
        // Back to what the core has.
        await getSettings()
          .then((settings) => setState(settings.overlay))
          .catch(() => undefined);
      }
    }
    sending.current = false;
  }, []);

  const update = useCallback(
    (patch: OverlayPatch) => {
      setError(null);
      setState((current) => (current ? { ...current, ...patch } : current));
      pending.current = { ...pending.current, ...patch };
      if (!sending.current) void flush();
    },
    [flush],
  );

  const resetPosition = useCallback(() => {
    setError(null);
    resetOverlayPosition()
      .then((saved) => {
        if (mounted.current) setState(saved);
      })
      .catch((reason: unknown) => {
        if (mounted.current) setError({ key: "overlay.saveError", reason });
      });
  }, []);

  return { overlay, update, resetPosition, error };
}
