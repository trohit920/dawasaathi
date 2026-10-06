/**
 * @file Authority F: privacy. The photo crosses a dashed "outside India" line and is
 * gone; no accounts, no tracking.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { Body, Reveal } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { DrawOn } from "../../components/Sketch";
import { useLayout } from "../../components/scale";
import { PRIVACY, say } from "../../lib/copy";
import { sketchLine, sketchRect } from "../../lib/sketch";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function F(): React.JSX.Element {
  const frame = useCurrentFrame();
  const { language } = useProgram();
  const { u } = useLayout();
  const w = u(1300);
  const h = u(360);
  const x = interpolate(frame, [15, 75], [u(80), w - u(300)], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fade = interpolate(frame, [95, 125], [1, 0.25], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stamp = interpolate(frame, [85, 95], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: u(30), paddingBottom: u(140) }}>
      <div style={{ position: "relative", width: w, height: h }}>
        <svg width={w} height={h} style={{ position: "absolute" }}><DrawOn paths={sketchLine(w * 0.55, 0, w * 0.55, h, 21, { strokeLineDash: [14, 12], stroke: COLOR.amber })} from={0} to={20} color={COLOR.amber} /></svg>
        <div style={{ position: "absolute", left: w * 0.57, top: 0, fontSize: u(28), fontWeight: 700, color: COLOR.amberText, maxWidth: w * 0.4 }}>{say(PRIVACY.outside, language)}</div>
        <svg width={u(220)} height={u(160)} style={{ position: "absolute", left: x, top: h * 0.4, opacity: fade }}><DrawOn paths={sketchRect(6, 6, u(200), u(140), 22, { fill: COLOR.tealTint, fillStyle: "solid", stroke: COLOR.teal })} from={10} to={30} color={COLOR.teal} /></svg>
        <div style={{ position: "absolute", left: x + u(60), top: h * 0.4 + u(50), fontSize: u(32), fontWeight: 800, opacity: fade }}>{say(PRIVACY.photo, language)}</div>
        <div style={{ position: "absolute", left: x - u(20), top: h * 0.4 + u(170), opacity: stamp, transform: `rotate(-6deg) scale(${String(0.8 + 0.2 * stamp)})`, border: `${String(u(4))}px solid ${COLOR.amber}`, color: COLOR.amberText, borderRadius: u(10), padding: `${String(u(6))}px ${String(u(16))}px`, fontSize: u(34), fontWeight: 800, background: COLOR.paper }}>{say(PRIVACY.notStored, language)}</div>
      </div>
      <div style={{ display: "flex", gap: u(40) }}>
        {[PRIVACY.notStored, PRIVACY.noAccounts, PRIVACY.noTracking].map((t, i) => <Reveal key={t.en} at={40 + i * 20}><Body size={44} color={COLOR.ink}>{say(t, language)}</Body></Reveal>)}
      </div>
    </div>
  );
}
