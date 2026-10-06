/**
 * @file Clip: no safe match. The trap demo strip's reading, the real NO_SAFE_MATCH
 * result, and the safety line. Badged throughout.
 */
import { DemoBadge, SafetyBar } from "../components/Labels";
import { Body, Reveal, Split, Title, usePhoneHeight } from "../components/Layout";
import { PhoneShot } from "../components/Phone";
import { Stage } from "../components/Stage";
import { SAFETY } from "../lib/copy";
import { COLOR } from "../lib/theme";
import { programTiming } from "../lib/timing";

/** C1: the reading. */
function C1(): React.JSX.Element {
  const phoneH = usePhoneHeight();
  return <Split row text={<><Reveal at={0}><Title size={68}>Same medicine, a different strength.</Title></Reveal><DemoBadge language="en" /></>} visual={<PhoneShot src="app/en-confirm-08.png" height={phoneH} />} />;
}

/** C2: the result. */
function C2(): React.JSX.Element {
  const phoneH = usePhoneHeight();
  return <Split row text={<><Reveal at={0}><Title size={76}><span style={{ color: COLOR.amberText }}>{SAFETY.noSafe.en}.</span></Title></Reveal><Reveal at={10}><Body size={42} color={COLOR.ink}>{SAFETY.neverGuesses.en}</Body></Reveal><DemoBadge language="en" /><SafetyBar language="en" /></>} visual={<PhoneShot src="app/en-result-08.png" height={phoneH} />} />;
}

/** C3: the safety line. */
function C3(): React.JSX.Element {
  const phoneH = usePhoneHeight();
  return <Split row text={<><Reveal at={0}><SafetyBar language="en" /></Reveal><DemoBadge language="en" /></>} visual={<PhoneShot src="app/en-result-08.png" height={phoneH} />} />;
}

/** The clip. */
export function NoSafeMatch(): React.JSX.Element {
  return <Stage timing={programTiming("clip-nosafematch")} scenes={{ C1, C2, C3 }} captionLanguage="en" />;
}
