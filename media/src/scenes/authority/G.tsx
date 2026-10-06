/**
 * @file Authority G: open code, measured numbers from results.json, pending chips.
 */
import { Reveal, Split, Title } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { ProofTiles } from "../../components/Visuals";
import { AUTHORITY, say } from "../../lib/copy";

/** The scene. */
export function G(): React.JSX.Element {
  const { language } = useProgram();
  return <Split ratio={0.36} text={<Reveal at={4}><Title size={64}>{say(AUTHORITY.openCode, language)}</Title></Reveal>} visual={<ProofTiles language={language} start={14} />} />;
}
