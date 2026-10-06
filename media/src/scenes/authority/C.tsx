/**
 * @file Authority C: Kendra dots from our fetched list with its count and date, and the
 * cited Kendra count with its source.
 */
import { KendraDots } from "../../components/KendraDots";
import { SourceLine } from "../../components/Labels";
import { Body, Figure, Reveal, Split } from "../../components/Layout";
import { useProgram } from "../../components/Program";
import { useLayout } from "../../components/scale";
import { PROBLEM, say } from "../../lib/copy";
import { fact, factIn, sourceLineIn } from "../../lib/facts";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function C(): React.JSX.Element {
  const { language } = useProgram();
  const { u } = useLayout();
  return (
    <Split
      ratio={0.5}
      text={<>
        <Reveal at={6}><Figure value={fact("cited_kendras_2026_06_30")} label={`${say(PROBLEM.kendras, language)} (${factIn("cited_kendras_2026_06_30_asof", language)})`} size={120} /><SourceLine text={sourceLineIn("cited_kendras_2026_06_30", language)} language={language} /></Reveal>
        <Reveal at={60}><Body color={COLOR.ink}>{say(PROBLEM.knowName, language)}</Body></Reveal>
      </>}
      visual={<div><KendraDots width={u(620)} height={u(680)} from={0} to={150} radius={u(2.6)} /><SourceLine text={`${say(PROBLEM.ourList, language)}: ${fact("kendra_verified")} (${factIn("kendra_fetched", language)})`} language={language} /></div>}
    />
  );
}
