/**
 * @file The video outputs (pure data) and frame-grid frame selection: which composition,
 * size and audio program each MP4 uses, and the still frames a grid samples.
 */
import type { ProgramTiming } from "./timing";

/** One rendered MP4. */
export interface VideoSpec {
  readonly id: string;
  readonly program: string;
  readonly width: number;
  readonly height: number;
  /** Also sample the first and last frame in the grid (authority disclaimers). */
  readonly ends: boolean;
}

const HALF = 2;
const P = { width: 1080, height: 1350 };
const L = { width: 1920, height: 1080 };
const V = { width: 1080, height: 1920 };

/** Every MP4 in media/out. */
export const VIDEOS: readonly VideoSpec[] = [
  { id: "hero-1080x1350", program: "hero", ...P, ends: false },
  { id: "hero-1920x1080", program: "hero", ...L, ends: false },
  { id: "teaser-hi-1080x1920", program: "teaser-hi", ...V, ends: false },
  { id: "authority-en-1920x1080", program: "authority-en", ...L, ends: true },
  { id: "authority-hi-1920x1080", program: "authority-hi", ...L, ends: true },
  { id: "clip-savings-1080x1350", program: "clip-savings", ...P, ends: false },
  { id: "clip-savings-1920x1080", program: "clip-savings", ...L, ends: false },
  { id: "clip-nosafematch-1080x1350", program: "clip-nosafematch", ...P, ends: false },
  { id: "clip-nosafematch-1920x1080", program: "clip-nosafematch", ...L, ends: false },
  { id: "clip-mcp-1920x1080", program: "clip-mcp", ...L, ends: false },
  { id: "tour-1080x1350", program: "tour", ...P, ends: true },
  { id: "linkedin-hero-1080x1350", program: "linkedin-hero", ...P, ends: true },
  { id: "tour-1920x1080", program: "tour", ...L, ends: true },
];

/** Frames a grid samples: each scene's midpoint, plus first and last when asked. */
export function gridFrames(t: ProgramTiming, ends: boolean): number[] {
  const mids = t.scenes.map((s) => s.from + Math.floor(s.durationInFrames / HALF));
  return ends ? [0, ...mids, t.totalFrames - 1] : mids;
}
