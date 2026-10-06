/**
 * @file Hero S7, close: the pharmacist slip (demo marked), the Hindi read-aloud, then
 * the end card with the open-source line, deployment status and disclaimer.
 */
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DemoBadge, Disclaimer } from "../../components/Labels";
import { Body, Reveal, Split, Title, usePhoneHeight } from "../../components/Layout";
import { PhoneShot } from "../../components/Phone";
import { useProgram } from "../../components/Program";
import { useLayout } from "../../components/scale";
import { COMMON, TOUR } from "../../lib/copy";
import { sceneLines } from "../../lib/timing";
import { COLOR } from "../../lib/theme";

/** Animated voice bars while the Hindi line plays. */
function VoiceBars({ from, to }: { readonly from: number; readonly to: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const on = frame >= from && frame < to;
  return (
    <div style={{ display: "flex", gap: u(8), alignItems: "center", height: u(60) }}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <div key={i} style={{ width: u(12), borderRadius: u(6), background: COLOR.teal, height: on ? u(16 + 36 * Math.abs(Math.sin((frame + i * 5) / 4))) : u(10) }} />)}
      <Body size={30} color={COLOR.ink}>हिंदी में पढ़कर सुनाया गया</Body>
    </div>
  );
}

/** End card. */
function EndCard(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ position: "absolute", inset: 0, background: COLOR.paper, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: u(24) }}>
      <Title size={110}>DawaSaathi</Title>
      <Body size={44} color={COLOR.ink}>{COMMON.openSource.en}</Body>
      <Body size={34}>{COMMON.notDeployed.en}</Body>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: u(150) }}><Disclaimer language="en" /></div>
    </div>
  );
}

/** The scene. */
export function S7Close(): React.JSX.Element {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { timing } = useProgram();
  const phoneH = usePhoneHeight();
  const lines = sceneLines(timing, "S7");
  const hindi = lines.find((l) => l.language === "hi");
  const endAt = lines.at(-1)?.from ?? durationInFrames;
  const endOpacity = interpolate(frame, [endAt, endAt + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <>
      <Split
        row
        ratio={0.45}
        text={<><Reveal at={4}><Title size={66}>A slip for the pharmacist.</Title></Reveal><Reveal at={4}><DemoBadge language="en" /></Reveal><Reveal at={60}><Body size={38} color={COLOR.ink}>{TOUR.list.en}</Body></Reveal><VoiceBars from={hindi?.from ?? 0} to={hindi?.to ?? 0} /></>}
        visual={<PhoneShot src="app/en-slip-02.png" height={phoneH} />}
      />
      <div style={{ opacity: endOpacity }}><EndCard /></div>
    </>
  );
}
