/**
 * @file Layout scale shared by components: one unit is 1/1080 of the shorter side, so
 * the same scene works at 1080x1350, 1920x1080 and 1080x1920.
 */
import { useVideoConfig } from "remotion";

/** Aspect ratios above which a frame counts as wide (landscape) or tall (vertical). */
const WIDE_RATIO = 1.2;
const TALL_RATIO = 1.5;

/** Base size the designs are drawn at. */
const BASE = 1080;

/** Size helper and orientation for the current composition. */
export function useLayout(): { readonly u: (px: number) => number; readonly wide: boolean; readonly tall: boolean; readonly width: number; readonly height: number } {
  const { width, height } = useVideoConfig();
  const k = Math.min(width, height) / BASE;
  return { u: (px: number) => px * k, wide: width / height > WIDE_RATIO, tall: height / width > TALL_RATIO, width, height };
}
