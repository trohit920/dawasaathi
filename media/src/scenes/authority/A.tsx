/**
 * @file Authority A: title and the disclaimer bar (visible from the first frame).
 */
import { Disclaimer } from "../../components/Labels";
import { Body, Title } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { useLayout } from "../../components/scale";
import { AUTHORITY, COMMON, say } from "../../lib/copy";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function A(): React.JSX.Element {
  const { language } = useProgram();
  const { u } = useLayout();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", padding: `0 ${String(u(130))}px` }}>
      <div style={{ width: u(120), height: u(10), background: COLOR.teal, borderRadius: u(5), marginBottom: u(30) }} />
      <Title size={86}>{say(AUTHORITY.title, language)}</Title>
      <div style={{ marginTop: u(20) }}><Body size={40}>{say(COMMON.openSource, language)}</Body></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: u(150) }}><Disclaimer language={language} /></div>
    </div>
  );
}
