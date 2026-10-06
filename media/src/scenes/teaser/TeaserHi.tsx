/**
 * @file Hindi teaser (20 s, 1080x1920): photograph, confirm then exact generic, no safe
 * match, independent open-source close. Synthetic strip shots badged; results carry the
 * safety line.
 */
import { useCurrentFrame } from "remotion";
import { DemoBadge, Disclaimer, IllustrativeMrpNote, SafetyBar } from "../../components/Labels";
import { Body, Reveal, Title } from "../../components/Layout";
import { Flash, PhoneShot } from "../../components/Phone";
import { useProgram } from "../../components/Program";
import { Stage } from "../../components/Stage";
import { useLayout } from "../../components/scale";
import { StripViewfinder } from "../../components/Visuals";
import { COMMON, SAFETY } from "../../lib/copy";
import { COLOR } from "../../lib/theme";
import { cueIn, programTiming, sceneLines } from "../../lib/timing";

/** Vertical column: text on top, visual below. */
function Column({ top, visual }: { readonly top: React.ReactNode; readonly visual: React.ReactNode }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: u(36), padding: `${String(u(120))}px ${String(u(70))}px ${String(u(260))}px` }}>
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: u(18) }}>{top}</div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>{visual}</div>
    </div>
  );
}

/** T1: photograph the strip. */
function T1(): React.JSX.Element {
  const { timing } = useProgram();
  const { u } = useLayout();
  const shutter = cueIn(timing, "T1", "shutter") ?? 6;
  return <><Column top={<><Reveal at={0}><Title size={100}>दवा की फ़ोटो खींचिए</Title></Reveal><Reveal at={20}><Body size={52} color={COLOR.teal}>जन औषधि का सस्ता विकल्प जानिए</Body></Reveal></>} visual={<StripViewfinder src="app/strip-02.webp" width={u(940)} language="hi" />} /><Flash at={shutter} /></>;
}

/** T2: confirm, then the exact generic. */
function T2(): React.JSX.Element {
  const frame = useCurrentFrame();
  const { timing } = useProgram();
  const { height, u } = useLayout();
  const switchAt = Math.floor((sceneLines(timing, "T2")[0]?.to ?? 60) * 0.45);
  const src = frame < switchAt ? "app/hi-confirm-02.png" : "app/hi-result-02.png";
  return <Column top={<><Reveal at={0}><Title size={76}>पहले पुष्टि, फिर ठीक वही जेनेरिक</Title></Reveal><DemoBadge language="hi" />{frame >= switchAt ? <><IllustrativeMrpNote language="hi" /><SafetyBar language="hi" /></> : null}</>} visual={<PhoneShot src={src} height={height - u(900)} />} />;
}

/** T3: no safe match. */
function T3(): React.JSX.Element {
  const { height, u } = useLayout();
  return <Column top={<><Reveal at={0}><Title size={80}><span style={{ color: COLOR.amberText }}>{SAFETY.noSafe.hi}</span></Title></Reveal><Body size={46} color={COLOR.ink}>अपने फ़ार्मासिस्ट से पूछें</Body><DemoBadge language="hi" /><SafetyBar language="hi" /></>} visual={<PhoneShot src="app/hi-result-08.png" height={height - u(1000)} />} />;
}

/** T4: close. */
function T4(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: u(30), padding: u(70), textAlign: "center" }}>
      <Title size={120}>दवासाथी</Title>
      <Body size={56} color={COLOR.ink}>स्वतंत्र, ओपन-सोर्स प्रोजेक्ट</Body>
      <Body size={40}>{COMMON.notDeployed.hi}</Body>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: u(300) }}><Disclaimer language="hi" /></div>
    </div>
  );
}

/** The teaser. */
export function TeaserHi(): React.JSX.Element {
  const { u } = useLayout();
  return <Stage timing={programTiming("teaser-hi")} scenes={{ T1, T2, T3, T4 }} captionLanguage="hi" captionBottom={u(110)} />;
}
