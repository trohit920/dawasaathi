/**
 * @file Authority D: the demo flow in the real app (photograph, confirm, exact generic,
 * nearby Kendras), badged as illustrative, with the safety line.
 */
import { DemoBadge, IllustrativeMrpNote, SafetyBar } from "../../components/Labels";
import { Reveal } from "../../components/Layout";
import { PhoneShot } from "../../components/Phone";
import { useProgram } from "../../components/Program";
import { useLayout } from "../../components/scale";
import { STEPS, say } from "../../lib/copy";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function D(): React.JSX.Element {
  const { language } = useProgram();
  const { u } = useLayout();
  const lang = language === "hi" ? "hi" : "en";
  const shots = [["scan-consent", STEPS.photograph], ["confirm-02", STEPS.confirm], ["result-02", STEPS.exact], ["kendras", STEPS.kendras]] as const;
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: u(22), paddingTop: u(40) }}>
      <div style={{ display: "flex", gap: u(20), alignItems: "center" }}><DemoBadge language={language} /></div>
      <div style={{ display: "flex", gap: u(34) }}>
        {shots.map(([name, label], i) => (
          <Reveal key={name} at={i * 45}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: u(12) }}>
              <PhoneShot src={`app/${lang}-${name}.png`} height={u(650)} enterAt={i * 45} />
              <div style={{ fontSize: u(30), fontWeight: 800, color: COLOR.teal }}>{say(label, language)}</div>
            </div>
          </Reveal>
        ))}
      </div>
      <div style={{ display: "flex", gap: u(20), alignItems: "center" }}><IllustrativeMrpNote language={language} /><div style={{ width: u(820) }}><SafetyBar language={language} /></div></div>
    </div>
  );
}
