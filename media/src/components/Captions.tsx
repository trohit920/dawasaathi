/**
 * @file Burned-in captions: the narration line being spoken (or its subtitle in another
 * language), split into short chunks shown in proportion to the line's time.
 */
import { useCurrentFrame } from "remotion";
import type { ProgramTiming } from "../lib/timing";
import { COLOR, fontFor } from "../lib/theme";
import { useLayout } from "./scale";

const MAX_CHUNK = 84;
const CLAUSE = /(?<=[.!?।:;,])\s+/u;

/** Split text into chunks of at most MAX_CHUNK characters at clause breaks. */
export function captionChunks(text: string): string[] {
  const out: string[] = [];
  let current = "";
  for (const clause of text.split(CLAUSE)) {
    const next = current === "" ? clause : `${current} ${clause}`;
    if (next.length <= MAX_CHUNK || current === "") current = next;
    else { out.push(current); current = clause; }
  }
  if (current !== "") out.push(current);
  return out;
}

/** Caption text at an absolute frame, or null between lines. */
export function captionAt(t: ProgramTiming, frame: number, language: string): string | null {
  const line = t.lines.find((l) => frame >= l.from && frame < l.to + 6);
  if (line === undefined) return null;
  const text = language === t.language ? line.text : (line.subtitles[language] ?? line.text);
  const chunks = captionChunks(text);
  const total = chunks.reduce((n, c) => n + c.length, 0);
  let at = ((frame - line.from) / Math.max(1, line.to - line.from)) * total;
  for (const chunk of chunks) {
    if (at < chunk.length) return chunk;
    at -= chunk.length;
  }
  return chunks.at(-1) ?? null;
}

/** Caption box at the bottom of the frame. */
export function Captions({ timing, language, bottom, scale = 1 }: { readonly timing: ProgramTiming; readonly language: string; readonly bottom: number; readonly scale?: number }): React.JSX.Element | null {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const text = captionAt(timing, frame, language);
  if (text === null) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom, display: "flex", justifyContent: "center", zIndex: 45 }}>
      <div style={{ maxWidth: scale > 1 ? "92%" : "84%", background: "rgba(31,42,46,0.88)", color: COLOR.paper, borderRadius: u(14), padding: `${String(u(10))}px ${String(u(22))}px`, fontFamily: fontFor(language), fontSize: u(38 * scale), fontWeight: 600, lineHeight: 1.35, textAlign: "center" }}>{text}</div>
    </div>
  );
}
