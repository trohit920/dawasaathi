"use client";
/**
 * @file The one-time savings roll, driven outside React: each animation frame writes the
 * eased progress straight to the DOM through `onFrame` (no re-render per frame, so the
 * main thread stays free on a slow phone). Reduced motion and server render skip it.
 * `settled` turns true once, after the roll, so the final value is announced once.
 */
import { useEffect, useState, useSyncExternalStore } from "react";

/** Roll duration in milliseconds. */
export const ROLL_MS = 1100;
/** Cubic ease-out exponent. */
const EASE_POWER = 3;
const REDUCED = "(prefers-reduced-motion: reduce)";

/** Subscribe to the reduced-motion media query. */
function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => { query.removeEventListener("change", onChange); };
}

/** True when the user prefers reduced motion (server render assumes reduced). */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => true);
}

/** Run the roll once, calling onFrame(progress 0..1); returns whether it has settled. */
export function useRoll(onFrame: (progress: number) => void): boolean {
  const reduced = usePrefersReducedMotion();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (reduced) {
      onFrame(1);
      setSettled(true);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      const linear = Math.min(1, (now - start) / ROLL_MS);
      onFrame(1 - (1 - linear) ** EASE_POWER);
      if (linear < 1) frame = requestAnimationFrame(tick);
      else setSettled(true);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); };
  }, [reduced, onFrame]);
  return settled;
}
