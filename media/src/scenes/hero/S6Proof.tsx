/**
 * @file Hero S6, the proof: measured numbers from results.json and the pending chips.
 */
import { Reveal, Split, Title } from "../../components/Layout";
import { ProofTiles } from "../../components/Visuals";

const PROOF_TITLE = "Every DawaSaathi number on screen is measured; public statistics are cited.";

/** The scene. */
export function S6Proof(): React.JSX.Element {
  return (
    <Split
      ratio={0.36}
      text={<Reveal at={4}><Title size={60}>{PROOF_TITLE}</Title></Reveal>}
      visual={<ProofTiles language="en" start={14} />}
    />
  );
}
