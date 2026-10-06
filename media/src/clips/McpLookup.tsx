/**
 * @file Clip: the MCP server. A terminal shows the real tool calls and responses
 * captured from the server (exact match, then NO_SAFE_MATCH), each with the safety line.
 */
import { interpolate, useCurrentFrame } from "remotion";
import transcript from "../generated/mcp-transcript.json";
import { SafetyBar } from "../components/Labels";
import { Reveal, Title } from "../components/Layout";
import { Stage } from "../components/Stage";
import { useLayout } from "../components/scale";
import { COLOR } from "../lib/theme";
import { programTiming } from "../lib/timing";

const TOOL_NAMES = "search_generic · match_composition · find_kendras · compare_price";

/** Strength list of a request, e.g. "Telmisartan 40 mg + Amlodipine 5 mg". */
function requestText(index: number): string {
  const call = transcript[index];
  const comps = (call?.request.components ?? []) as { molecule: string; strength_value: string; strength_unit: string }[];
  return comps.map((c) => `${c.molecule} ${c.strength_value} ${c.strength_unit}`).join(" + ");
}

/** A terminal panel typing the call and its response. */
function Terminal({ index }: { readonly index: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const call = transcript[index];
  const response = call?.response ?? "";
  const shown = Math.floor(interpolate(frame, [10, 60], [0, response.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return (
    <div style={{ background: COLOR.ink, color: "#e6efee", borderRadius: u(20), padding: u(36), width: u(1640), fontFamily: "'DejaVu Sans Mono', monospace", fontSize: u(38), lineHeight: 1.45, whiteSpace: "pre-wrap" }}>
      <div style={{ color: "#8fd0c7" }}>{`> ${call?.tool ?? ""}(${requestText(index)}, Tablets)`}</div>
      <div>{response.slice(0, shown)}</div>
    </div>
  );
}

/** Centered column. */
function Column({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  const { u } = useLayout();
  return <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: u(30), paddingBottom: u(150) }}>{children}</div>;
}

/** C1: exact match. */
function C1(): React.JSX.Element {
  return <Column><Reveal at={0}><Title size={60}>Open MCP server: the same exact matcher</Title></Reveal><Terminal index={0} /></Column>;
}

/** C2: no safe match. */
function C2(): React.JSX.Element {
  return <Column><Reveal at={0}><Title size={60}>Never a closest match</Title></Reveal><Terminal index={1} /></Column>;
}

/** C3: tools and safety line. */
function C3(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <Column>
      <Reveal at={0}><Title size={70}>Every answer carries the safety line</Title></Reveal>
      <Reveal at={10}><div style={{ width: u(1300) }}><SafetyBar language="en" /></div></Reveal>
      <Reveal at={24}><div style={{ fontSize: u(38), fontFamily: "'DejaVu Sans Mono', monospace", color: COLOR.teal }}>{TOOL_NAMES}</div></Reveal>
      <Reveal at={36}><div style={{ fontSize: u(30), color: COLOR.inkSoft }}>Read-only tools. No data ships with the package.</div></Reveal>
    </Column>
  );
}

/** The clip. */
export function McpLookup(): React.JSX.Element {
  return <Stage timing={programTiming("clip-mcp")} scenes={{ C1, C2, C3 }} captionLanguage="en" />;
}
