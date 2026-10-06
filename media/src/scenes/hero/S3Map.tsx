/**
 * @file Hero S3, the hidden option: Kendra dots from our fetched list, the cited Kendra
 * count and price gap with their sources, and our own count with its fetch date.
 */
import { KendraDots } from "../../components/KendraDots";
import { Body, Figure, Reveal, Split } from "../../components/Layout";
import { SourceLine } from "../../components/Labels";
import { useLayout } from "../../components/scale";
import { PROBLEM } from "../../lib/copy";
import { fact, sourceLine } from "../../lib/facts";
import { COLOR } from "../../lib/theme";

/** The scene. */
export function S3Map(): React.JSX.Element {
  const { u, wide } = useLayout();
  return (
    <Split
      ratio={0.48}
      text={<>
        <Reveal at={6}><Figure value={fact("cited_kendras_2026_06_30")} label={`${PROBLEM.kendras.en} (${fact("cited_kendras_2026_06_30_asof")})`} size={130} /><SourceLine text={sourceLine("cited_kendras_2026_06_30")} language="en" /></Reveal>
        <Reveal at={70}><Figure value={fact("cited_price_gap")} label={PROBLEM.priceGap.en} size={84} /><SourceLine text={sourceLine("cited_price_gap")} language="en" /></Reveal>
        <Reveal at={150}><Body color={COLOR.ink}>{PROBLEM.knowName.en}</Body></Reveal>
      </>}
      visual={<div><KendraDots width={u(wide ? 640 : 520)} height={u(wide ? 700 : 470)} from={0} to={120} radius={u(2.6)} /><SourceLine text={`${PROBLEM.ourList.en}: ${fact("kendra_verified")} (${fact("kendra_fetched")})`} language="en" /></div>}
    />
  );
}
