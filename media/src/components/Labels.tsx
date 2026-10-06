/**
 * @file Fixed labels required on screen: placeholder-voice corner label, demo badge,
 * safety line, disclaimer bar, source line and pending chip.
 */
import { COMMON, say } from "../lib/copy";
import { COLOR, fontFor } from "../lib/theme";
import { useLayout } from "./scale";

/** Small corner label on every video. */
export function PlaceholderVoice({ language }: { readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  return <div style={{ position: "absolute", top: u(24), right: u(24), padding: `${String(u(6))}px ${String(u(14))}px`, borderRadius: u(999), border: `${String(u(2))}px solid ${COLOR.line}`, background: "rgba(255,255,255,0.92)", color: COLOR.inkSoft, fontFamily: fontFor(language), fontSize: u(22), fontWeight: 600, zIndex: 50 }}>{say(COMMON.placeholderVoice, language)}</div>;
}

/** "Illustrative demo: synthetic image" pill. */
export function DemoBadge({ language, size = 26 }: { readonly language: string; readonly size?: number }): React.JSX.Element {
  const { u } = useLayout();
  return <div style={{ display: "inline-block", alignSelf: "flex-start", padding: `${String(u(8))}px ${String(u(16))}px`, borderRadius: u(10), background: COLOR.ink, color: COLOR.paper, fontFamily: fontFor(language), fontSize: u(size), fontWeight: 700 }}>{say(COMMON.demoBadge, language)}</div>;
}

/** The safety line, always in full. */
export function SafetyBar({ language }: { readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ borderLeft: `${String(u(8))}px solid ${COLOR.amber}`, background: COLOR.amberTint, color: COLOR.amberText, padding: `${String(u(14))}px ${String(u(22))}px`, borderRadius: u(12), fontFamily: fontFor(language), fontSize: u(30), fontWeight: 700 }}>
      {say(COMMON.safety, language)}
      {language === "hi" ? <div style={{ fontFamily: fontFor("en"), fontSize: u(22), fontWeight: 600, marginTop: u(4) }}>{COMMON.safety.en}</div> : null}
    </div>
  );
}

/** Disclaimer bar (English always present). */
export function Disclaimer({ language }: { readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ background: COLOR.mist, borderTop: `${String(u(3))}px solid ${COLOR.line}`, color: COLOR.ink, padding: `${String(u(16))}px ${String(u(28))}px`, fontFamily: fontFor(language), fontSize: u(26), fontWeight: 700, textAlign: "center" }}>
      {language === "hi" ? <div>{COMMON.disclaimer.hi}</div> : null}
      <div style={{ fontFamily: fontFor("en") }}>{COMMON.disclaimer.en}</div>
    </div>
  );
}

/** Source line under a figure. */
export function SourceLine({ text, language }: { readonly text: string; readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  return <div style={{ color: COLOR.inkSoft, fontFamily: fontFor(language), fontSize: u(22), marginTop: u(8) }}>{text}</div>;
}

/** Shown next to every saving percentage: the branded price is illustrative. */
export function IllustrativeMrpNote({ language }: { readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ alignSelf: "flex-start", border: `${String(u(3))}px dashed ${COLOR.amber}`, background: COLOR.paper, color: COLOR.amberText, borderRadius: u(12), padding: `${String(u(8))}px ${String(u(16))}px`, fontFamily: fontFor(language), fontSize: u(26), fontWeight: 800 }} data-label="illustrative-mrp">
      {say(COMMON.illustrativeMrp, language)}
      {language === "hi" ? <div style={{ fontFamily: fontFor("en"), fontSize: u(20), fontWeight: 600 }}>{COMMON.illustrativeMrp.en}</div> : null}
    </div>
  );
}

/** Amber "pending" chip. */
export function PendingChip({ language }: { readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  return <span style={{ display: "inline-block", padding: `${String(u(4))}px ${String(u(14))}px`, borderRadius: u(999), background: COLOR.amberTint, color: COLOR.amberText, fontFamily: fontFor(language), fontSize: u(26), fontWeight: 800 }}>{say(COMMON.pending, language)}</span>;
}
