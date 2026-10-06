/**
 * @file LinkedIn hero (1080x1350): the hero scenes with large burned-in captions, no voice
 * and therefore no "Placeholder voice" label, music only. The first frames carry the
 * independence disclaimer; a 1-second end card shows the repository and the disclaimer.
 */
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Disclaimer } from "../../components/Labels";
import { Body, Title } from "../../components/Layout";
import { Stage } from "../../components/Stage";
import { useLayout } from "../../components/scale";
import { programTiming } from "../../lib/timing";
import { COLOR } from "../../lib/theme";
import { S1Table } from "./S1Table";
import { S2Problem } from "./S2Problem";
import { S3Map } from "./S3Map";
import { S4Moment } from "./S4Moment";
import { S5Safety } from "./S5Safety";
import { S6Proof } from "./S6Proof";
import { S7Close } from "./S7Close";

/** Repository shown on the end card. */
export const REPO_LABEL = "github.com/trohit920/dawasaathi";
/** Captions are this much larger than in the voiced films, for phone viewing. */
export const LINKEDIN_CAPTION_SCALE = 1.45;
/** Frames the opening disclaimer stays fully visible before fading. */
const OPENING_DISCLAIMER_FRAMES = 75;
const FADE_FRAMES = 15;

/** The 1-second end card. */
function EndCard(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <AbsoluteFill style={{ background: COLOR.paper, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: u(28) }}>
      <Title size={104}>DawaSaathi</Title>
      <Body size={40} color={COLOR.ink}>Open-source prototype, next to the official Jan Aushadhi Sugam app</Body>
      <div style={{ fontSize: u(56), fontWeight: 800, color: COLOR.ink }}>{REPO_LABEL}</div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: u(60) }}><Disclaimer language="en" /></div>
    </AbsoluteFill>
  );
}

/** Disclaimer bar over the opening frames. */
function OpeningDisclaimer(): React.JSX.Element | null {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const opacity = interpolate(frame, [OPENING_DISCLAIMER_FRAMES, OPENING_DISCLAIMER_FRAMES + FADE_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return opacity <= 0 ? null : <div style={{ position: "absolute", left: 0, right: 0, top: u(24), opacity, zIndex: 60 }}><Disclaimer language="en" /></div>;
}

const SCENES = { S1: S1Table, S2: S2Problem, S3: S3Map, S4: S4Moment, S5: S5Safety, S6: S6Proof, S7: S7Close, END: EndCard };

/** The LinkedIn hero film. */
export function LinkedInHero(): React.JSX.Element {
  return (
    <>
      <Stage timing={programTiming("linkedin-hero")} scenes={SCENES} captionLanguage="en" voiceLabel={false} captionScale={LINKEDIN_CAPTION_SCALE} />
      <OpeningDisclaimer />
    </>
  );
}
