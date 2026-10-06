/**
 * @file Hero S2, the problem: the cited out-of-pocket share with its source, and the
 * qualitative medicines line with its source.
 */
import { Body, Reveal, Split, Title } from "../../components/Layout";
import { SourceLine } from "../../components/Labels";
import { OopBars } from "../../components/Visuals";
import { useLayout } from "../../components/scale";
import { PROBLEM } from "../../lib/copy";
import { sourceLine } from "../../lib/facts";

/** The scene. */
export function S2Problem(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <Split
      text={<><Reveal at={4}><Title>Families pay a large share of healthcare themselves.</Title></Reveal><Reveal at={60}><Body>{PROBLEM.medicines.en}</Body><SourceLine text={sourceLine("cited_medicines_oop")} language="en" /></Reveal></>}
      visual={<OopBars language="en" from={10} width={u(640)} />}
    />
  );
}
