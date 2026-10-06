/**
 * @file Clip: the savings moment. Demo strip photographed, the real counter roll, then
 * the result with the safety line. Badged throughout.
 */
import { DemoBadge, IllustrativeMrpNote, SafetyBar } from "../components/Labels";
import { Reveal, Split, Title, usePhoneHeight } from "../components/Layout";
import { CounterPhone, Flash, PhoneShot } from "../components/Phone";
import { useProgram } from "../components/Program";
import { Stage } from "../components/Stage";
import { useLayout } from "../components/scale";
import { StripViewfinder } from "../components/Visuals";
import { STEPS } from "../lib/copy";
import { cueIn, programTiming } from "../lib/timing";

/** C1: photograph. */
function C1(): React.JSX.Element {
  const { timing } = useProgram();
  const { u } = useLayout();
  return <><Split text={<Reveal at={0}><Title size={72}>{STEPS.photograph.en}, {STEPS.confirm.en.toLowerCase()}.</Title></Reveal>} visual={<StripViewfinder src="app/strip-02.webp" width={u(820)} language="en" />} /><Flash at={cueIn(timing, "C1", "shutter") ?? 9} /></>;
}

/** C2: the counter roll. */
function C2(): React.JSX.Element {
  const { timing } = useProgram();
  const phoneH = usePhoneHeight();
  return <Split row text={<><Reveal at={0}><Title size={72}>{STEPS.exact.en}</Title></Reveal><DemoBadge language="en" /><IllustrativeMrpNote language="en" /><SafetyBar language="en" /></>} visual={<CounterPhone height={phoneH} start={cueIn(timing, "C2", "ticks") ?? 6} />} />;
}

/** C3: the safety line. */
function C3(): React.JSX.Element {
  const phoneH = usePhoneHeight();
  return <Split row text={<><Reveal at={0}><SafetyBar language="en" /></Reveal><DemoBadge language="en" /><IllustrativeMrpNote language="en" /></>} visual={<PhoneShot src="app/en-result-02-safety.png" height={phoneH} />} />;
}

/** The clip. */
export function SavingsMoment(): React.JSX.Element {
  return <Stage timing={programTiming("clip-savings")} scenes={{ C1, C2, C3 }} captionLanguage="en" />;
}
