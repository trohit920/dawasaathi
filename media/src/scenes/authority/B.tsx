/**
 * @file Authority B: cited out-of-pocket share (two years) and the medicines line, each
 * with its source.
 */
import { SourceLine } from "../../components/Labels";
import { Body, Reveal, Split, Title } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { OopBars } from "../../components/Visuals";
import { useLayout } from "../../components/scale";
import { PROBLEM, say } from "../../lib/copy";
import { sourceLineIn } from "../../lib/facts";

/** The scene. */
export function B(): React.JSX.Element {
  const { language } = useProgram();
  const { u } = useLayout();
  return (
    <Split
      text={<><Reveal at={4}><Title size={58}>{say(PROBLEM.oopTitle, language)}</Title></Reveal><Reveal at={90}><Body>{say(PROBLEM.medicines, language)}</Body><SourceLine text={sourceLineIn("cited_medicines_oop", language)} language={language} /></Reveal></>}
      visual={<OopBars language={language} from={10} width={u(700)} />}
    />
  );
}
