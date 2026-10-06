/**
 * @file Real app captures in a phone frame, the savings-counter frame sequence and the
 * shutter flash.
 */
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLOR } from "../lib/theme";
import { useLayout } from "./scale";

/** Native capture size (390 px at DPR 3). */
const SHOT_W = 1170;
const SHOT_H = 2532;
/** Number of captured counter frames (public/app/counter). */
export const COUNTER_FRAMES = 45;

/** A screenshot in a rounded phone frame that springs in at `enterAt`. */
export function PhoneShot({ src, height, enterAt = 0, offsetY = 0 }: { readonly src: string; readonly height: number; readonly enterAt?: number; readonly offsetY?: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u } = useLayout();
  const s = spring({ frame: frame - enterAt, fps, config: { damping: 18 } });
  const width = (height * SHOT_W) / SHOT_H;
  return (
    <div style={{ width, height, borderRadius: u(46), overflow: "hidden", border: `${String(u(10))}px solid ${COLOR.ink}`, boxShadow: `0 ${String(u(24))}px ${String(u(60))}px rgba(31,42,46,0.18)`, background: COLOR.paper, transform: `translateY(${String((1 - s) * u(80))}px)`, opacity: s }}>
      <Img src={staticFile(src)} style={{ width: "100%", transform: `translateY(${String(-offsetY)}px)` }} />
    </div>
  );
}

/** Frame path of the counter roll for a scene-relative frame. */
export function counterSrc(frame: number, start: number): string {
  const index = Math.max(0, Math.min(COUNTER_FRAMES - 1, frame - start));
  return `app/counter/${String(index).padStart(3, "0")}.png`;
}

/** Phone showing the counter roll starting at `start`. */
export function CounterPhone({ height, start }: { readonly height: number; readonly start: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  return <PhoneShot src={counterSrc(frame, start)} height={height} />;
}

/** White shutter flash at `at`. */
export function Flash({ at }: { readonly at: number }): React.JSX.Element | null {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [at, at + 2, at + 9], [0, 0.85, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return opacity <= 0 ? null : <div style={{ position: "absolute", inset: 0, background: COLOR.paper, opacity, zIndex: 40 }} />;
}
