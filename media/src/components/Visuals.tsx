/**
 * @file Reusable scene visuals: demo strip in a viewfinder, proof tiles from facts, the
 * cited out-of-pocket bars and the reads-confirms-decides flow.
 */
import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { COMMON, PROBLEM, PROOF, SAFETY, say } from "../lib/copy";
import { fact, sourceLineIn } from "../lib/facts";
import { sketchRect } from "../lib/sketch";
import { COLOR } from "../lib/theme";
import { DemoBadge, PendingChip, SourceLine } from "./Labels";
import { DrawOn } from "./Sketch";
import { useLayout } from "./scale";

/** A synthetic demo strip inside a camera viewfinder, always badged. */
export function StripViewfinder({ src, width, language }: { readonly src: string; readonly width: number; readonly language: string }): React.JSX.Element {
  const { u } = useLayout();
  const height = (width * 2) / 3;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: u(14) }}>
      <div style={{ position: "relative", width, height, borderRadius: u(28), overflow: "hidden", background: COLOR.ink, padding: u(18) }}>
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: u(14) }} />
        <div style={{ position: "absolute", inset: u(30), border: `${String(u(5))}px dashed ${COLOR.amber}`, borderRadius: u(18) }} />
      </div>
      <DemoBadge language={language} size={24} />
    </div>
  );
}

/** One proof tile. */
function Tile({ value, label, at, pending, language }: { readonly value: string; readonly label: string; readonly at: number; readonly pending?: boolean; readonly language: string }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const t = interpolate(frame, [at, at + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ opacity: t, border: `${String(u(3))}px solid ${pending === true ? COLOR.amber : COLOR.line}`, borderRadius: u(20), padding: u(26), background: pending === true ? COLOR.amberTint : COLOR.paper }}>
      {pending === true ? <PendingChip language={language} /> : <div style={{ fontSize: u(76), fontWeight: 800, color: COLOR.teal, lineHeight: 1 }}>{value}</div>}
      <div style={{ fontSize: u(30), fontWeight: 600, marginTop: u(12), color: COLOR.ink }}>{label}</div>
    </div>
  );
}

/** Measured and pending facts from results.json. */
export function ProofTiles({ language, start }: { readonly language: string; readonly start: number }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: u(22), width: "100%" }}>
      <Tile value={fact("unit_tests_total")} label={say(PROOF.tests, language)} at={start} language={language} />
      <Tile value={fact("mutation_false_matches")} label={`${say(PROOF.wrongMatches, language)}: ${fact("mutation_checks")} ${say(PROOF.inChecks, language)}`} at={start + 12} language={language} />
      <Tile value="" label={say(PROOF.realPhoto, language)} at={start + 24} pending language={language} />
      <Tile value="" label={say(PROOF.costPerScan, language)} at={start + 36} pending language={language} />
      <div style={{ gridColumn: "1 / span 2" }}><SourceLine text={say(COMMON.resultsSource, language)} language={language} /></div>
    </div>
  );
}

/** Cited out-of-pocket share, two sketched bars. */
export function OopBars({ language, from, width }: { readonly language: string; readonly from: number; readonly width: number }): React.JSX.Element {
  const { u } = useLayout();
  const h = width * 0.62;
  const bar = (share: number, x: number, seed: number): string[] => sketchRect(x, h * (1 - share), width * 0.3, h * share, seed, { fill: COLOR.tealTint, fillStyle: "hachure", stroke: COLOR.teal });
  const old = Number.parseFloat(fact("cited_oop_2013_14")) / 100;
  const now = Number.parseFloat(fact("cited_oop_2022_23")) / 100;
  return (
    <div>
      <svg width={width} height={h + u(10)}>
        <DrawOn paths={bar(old, width * 0.1, 7)} from={from} to={from + 25} color={COLOR.teal} />
        <DrawOn paths={bar(now, width * 0.6, 8)} from={from + 15} to={from + 40} color={COLOR.teal} />
      </svg>
      <div style={{ display: "flex", justifyContent: "space-around", fontSize: u(44), fontWeight: 800, color: COLOR.ink }}>
        <div>{fact("cited_oop_2013_14")}<div style={{ fontSize: u(26), fontWeight: 600, color: COLOR.inkSoft }}>{fact("cited_oop_2013_14_asof")}</div></div>
        <div style={{ color: COLOR.teal }}>{fact("cited_oop_2022_23")}<div style={{ fontSize: u(26), fontWeight: 600, color: COLOR.inkSoft }}>{fact("cited_oop_2022_23_asof")}</div></div>
      </div>
      <div style={{ fontSize: u(26), fontWeight: 600, marginTop: u(10) }}>{say(PROBLEM.oopTitle, language)}</div>
      <SourceLine text={sourceLineIn("cited_oop_2022_23", language)} language={language} />
    </div>
  );
}

/** Reads, confirms, decides: three boxes with arrows. */
export function SafetyFlow({ language, from }: { readonly language: string; readonly from: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { u, wide } = useLayout();
  const steps = [SAFETY.reads, SAFETY.confirms, SAFETY.decides];
  return (
    <div style={{ display: "flex", flexDirection: wide ? "row" : "column", alignItems: "center", gap: u(18) }}>
      {steps.map((s, i) => {
        const t = interpolate(frame, [from + i * 14, from + i * 14 + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={s.en} style={{ display: "flex", flexDirection: wide ? "row" : "column", alignItems: "center", gap: u(18), opacity: t }}>
            <div style={{ border: `${String(u(4))}px solid ${i === 2 ? COLOR.teal : COLOR.ink}`, borderRadius: u(18), padding: `${String(u(22))}px ${String(u(28))}px`, fontSize: u(36), fontWeight: 800, background: i === 2 ? COLOR.tealTint : COLOR.paper }}>{say(s, language)}</div>
            {i < 2 ? <div style={{ fontSize: u(48), color: COLOR.teal, fontWeight: 800 }}>{wide ? "→" : "↓"}</div> : null}
          </div>
        );
      })}
    </div>
  );
}
