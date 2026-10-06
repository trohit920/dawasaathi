/**
 * @file Authority H: the request (data permission, a pilot with pharmacist review), a
 * contact placeholder, and the disclaimer bar (visible on the last frame).
 */
import { Disclaimer } from "../../components/Labels";
import { Body, Reveal, Title } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { useLayout } from "../../components/scale";
import { AUTHORITY, say } from "../../lib/copy";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function H(): React.JSX.Element {
  const { language } = useProgram();
  const { u } = useLayout();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: u(26), padding: `0 ${String(u(130))}px ${String(u(200))}px` }}>
      <Reveal at={0}><Title size={70}>{say(AUTHORITY.askTitle, language)}</Title></Reveal>
      {[AUTHORITY.askData, AUTHORITY.askPilot].map((t, i) => (
        <Reveal key={t.en} at={20 + i * 30}><div style={{ display: "flex", gap: u(20), alignItems: "baseline" }}><div style={{ width: u(18), height: u(18), borderRadius: u(9), background: COLOR.teal, flex: "none" }} /><Body size={44} color={COLOR.ink}>{say(t, language)}</Body></div></Reveal>
      ))}
      <Reveal at={80}><Body size={32}>{say(AUTHORITY.contact, language)}</Body></Reveal>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: u(150) }}><Disclaimer language={language} /></div>
    </div>
  );
}
