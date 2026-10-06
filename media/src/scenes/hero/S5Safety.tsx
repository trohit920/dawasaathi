/**
 * @file Hero S5, the safety: the real NO_SAFE_MATCH result for the trap demo strip, with
 * the badge and the safety line.
 */
import { DemoBadge, SafetyBar } from "../../components/Labels";
import { Body, Reveal, Split, Title, usePhoneHeight } from "../../components/Layout";
import { PhoneShot } from "../../components/Phone";
import { SAFETY } from "../../lib/copy";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function S5Safety(): React.JSX.Element {
  const phoneH = usePhoneHeight();
  return (
    <Split
        row
      ratio={0.45}
      text={<>
        <Reveal at={4}><Title size={72}><span style={{ color: COLOR.amberText }}>{SAFETY.noSafe.en}.</span></Title></Reveal>
        <Reveal at={24}><Body size={42} color={COLOR.ink}>Same medicine, different strength. Show this to your pharmacist.</Body></Reveal>
        <Reveal at={120}><Title size={56}>{SAFETY.neverGuesses.en}</Title></Reveal>
        <Reveal at={4}><DemoBadge language="en" /></Reveal>
        <Reveal at={30}><SafetyBar language="en" /></Reveal>
      </>}
      visual={<PhoneShot src="app/en-result-08.png" height={phoneH} />}
    />
  );
}
