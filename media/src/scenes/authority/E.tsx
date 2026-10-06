/**
 * @file Authority E: the safety design (the model reads, the person confirms, the code
 * decides) and the amber no-safe-match card.
 */
import { Body, Reveal } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { SafetyFlow } from "../../components/Visuals";
import { useLayout } from "../../components/scale";
import { SAFETY, say } from "../../lib/copy";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function E(): React.JSX.Element {
  const { language } = useProgram();
  const { u } = useLayout();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: u(50), paddingBottom: u(120) }}>
      <SafetyFlow language={language} from={6} />
      <Reveal at={90}><Body size={36} color={COLOR.ink}>{say(SAFETY.identical, language)}</Body></Reveal>
      <Reveal at={200}>
        <div style={{ border: `${String(u(4))}px solid ${COLOR.amber}`, background: COLOR.amberTint, borderRadius: u(22), padding: `${String(u(24))}px ${String(u(40))}px`, textAlign: "center" }}>
          <div style={{ fontSize: u(54), fontWeight: 800, color: COLOR.amberText }}>{say(SAFETY.noSafe, language)}</div>
          <div style={{ fontSize: u(34), fontWeight: 600, color: COLOR.ink }}>{say(SAFETY.askPharmacist, language)}</div>
        </div>
      </Reveal>
    </div>
  );
}
