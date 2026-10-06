/**
 * @file Hand-drawn strokes that draw themselves on (stroke-dash animation over path
 * length), using seeded roughjs paths.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { COLOR } from "../lib/theme";

/** Paths drawn on between `from` and `to` (scene-relative frames). */
export function DrawOn({ paths, from, to, color = COLOR.ink, width = 3, fill = "none" }: { readonly paths: readonly string[]; readonly from: number; readonly to: number; readonly color?: string; readonly width?: number; readonly fill?: string }): React.JSX.Element {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <g>
      {paths.map((d, i) => <path key={i} d={d} pathLength={1} fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - progress} />)}
    </g>
  );
}
