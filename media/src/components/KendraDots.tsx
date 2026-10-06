/**
 * @file Kendra locations from our fetched list as dots (no map outline). Dots appear in a
 * seeded order between `from` and `to`.
 */
import { interpolate, useCurrentFrame } from "remotion";
import dots from "../generated/kendra-dots.json";
import { COLOR } from "../lib/theme";

const LAT: readonly [number, number] = [6.5, 37.2];
const LNG: readonly [number, number] = [68.0, 97.5];
const SEED = 42;

/** Seeded reveal rank for each dot. */
function ranks(count: number): number[] {
  let state = SEED;
  const values = Array.from({ length: count }, () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  });
  return values;
}
const RANK = ranks(dots.dots.length);

/** The dot field inside a width x height box. */
export function KendraDots({ width, height, from, to, radius }: { readonly width: number; readonly height: number; readonly from: number; readonly to: number; readonly radius: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  const shown = interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const scale = Math.min(width / (LNG[1] - LNG[0]), height / (LAT[1] - LAT[0]));
  return (
    <svg width={width} height={height}>
      {dots.dots.map(([lat, lng], i) => ((RANK[i] ?? 1) <= shown ? <circle key={i} cx={((lng ?? 0) - LNG[0]) * scale} cy={(LAT[1] - (lat ?? 0)) * scale} r={radius} fill={COLOR.teal} opacity={0.75} /> : null))}
    </svg>
  );
}
