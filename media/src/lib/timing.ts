/**
 * @file Typed access to the generated timing files (scenes and narration lines in
 * frames), written by the TTS step. Every composition's length comes from here.
 */
import authorityEn from "../generated/timing/authority-en.json";
import authorityHi from "../generated/timing/authority-hi.json";
import clipMcp from "../generated/timing/clip-mcp.json";
import clipNoSafe from "../generated/timing/clip-nosafematch.json";
import clipSavings from "../generated/timing/clip-savings.json";
import hero from "../generated/timing/hero.json";
import teaser from "../generated/timing/teaser-hi.json";
import tour from "../generated/timing/tour.json";

/** One scene span in frames. */
export interface SceneTiming {
  readonly id: string;
  readonly from: number;
  readonly durationInFrames: number;
}

/** One narration line in frames. */
export interface LineTiming {
  readonly scene: string;
  readonly language: string;
  readonly text: string;
  readonly subtitles: Readonly<Record<string, string>>;
  readonly from: number;
  readonly to: number;
}

/** A program's timing. */
export interface ProgramTiming {
  readonly program: string;
  readonly language: string;
  readonly totalFrames: number;
  readonly scenes: readonly SceneTiming[];
  readonly lines: readonly LineTiming[];
  readonly cues: readonly { readonly sound: string; readonly frame: number }[];
}

/** Frames of the LinkedIn hero's end card (1 s at 30 fps). */
export const END_CARD_FRAMES = 30;

/** The LinkedIn hero: the hero timing (captions only, no voice) plus a 1-second end card scene "END". */
export function withEndCard(base: ProgramTiming, program: string): ProgramTiming {
  return { ...base, program, totalFrames: base.totalFrames + END_CARD_FRAMES, scenes: [...base.scenes, { id: "END", from: base.totalFrames, durationInFrames: END_CARD_FRAMES }], cues: [] };
}

/** Every program's timing by name. */
export const TIMING: Readonly<Record<string, ProgramTiming>> = {
  hero, "teaser-hi": teaser, tour, "authority-en": authorityEn, "authority-hi": authorityHi,
  "clip-savings": clipSavings, "clip-nosafematch": clipNoSafe, "clip-mcp": clipMcp,
  "linkedin-hero": withEndCard(hero, "linkedin-hero"),
};

/** Raised when a composition asks for an unknown program or scene. */
export class TimingLookupError extends Error {
  override readonly name = "TimingLookupError";
}

/** Timing of a program. */
export function programTiming(name: string): ProgramTiming {
  const t = TIMING[name];
  if (t === undefined) throw new TimingLookupError(`no timing for ${name}`);
  return t;
}

/** A scene of a program. */
export function scene(t: ProgramTiming, id: string): SceneTiming {
  const s = t.scenes.find((x) => x.id === id);
  if (s === undefined) throw new TimingLookupError(`${t.program} has no scene ${id}`);
  return s;
}

/** Lines of a scene, with frames relative to the scene start. */
export function sceneLines(t: ProgramTiming, id: string): LineTiming[] {
  const s = scene(t, id);
  return t.lines.filter((l) => l.scene === id).map((l) => ({ ...l, from: l.from - s.from, to: l.to - s.from }));
}

/** Cue frame relative to a scene start (first cue of that sound inside the scene), or null. */
export function cueIn(t: ProgramTiming, id: string, sound: string): number | null {
  const s = scene(t, id);
  const cue = t.cues.find((c) => c.sound === sound && c.frame >= s.from && c.frame < s.from + s.durationInFrames);
  return cue === undefined ? null : cue.frame - s.from;
}
