/**
 * @file Scan flow state machine (pure): captured, extracted, confirmed, matched.
 * The matcher may only run from "confirmed", so no match is ever shown for a reading
 * the user has not checked. Editing a confirmed reading sends it back to "extracted".
 * The state holds the confirm-screen Reading (never the raw model extraction), so what
 * is shown and confirmed is exactly what is matched.
 */
import type { Reading } from "../match/reading";

/** Where a reading came from: a photo scan, typed by the user, or the demo gallery. */
export type Source = { readonly kind: "scan" } | { readonly kind: "typed" } | { readonly kind: "demo"; readonly demoId: string };

/** Entry source as reported in payloads (contracts typed-entry.md, report-grievance.md). */
export type FlowEntrySource = "photo" | "typed" | "demo";

/** Flow state. */
export type FlowState =
  | { readonly stage: "empty" }
  | { readonly stage: "captured"; readonly source: Source }
  | { readonly stage: "extracted"; readonly source: Source; readonly reading: Reading; readonly hintFields: readonly string[] }
  | { readonly stage: "confirmed"; readonly source: Source; readonly reading: Reading }
  | { readonly stage: "matched"; readonly source: Source; readonly reading: Reading };

/** Flow events. */
export type FlowAction =
  | { readonly type: "CAPTURED"; readonly source: Source }
  | { readonly type: "EXTRACTED"; readonly source: Source; readonly reading: Reading; readonly hintFields?: readonly string[] }
  | { readonly type: "EDITED"; readonly reading: Reading }
  | { readonly type: "CONFIRMED" }
  | { readonly type: "MATCHED" }
  | { readonly type: "RESET" };

/** Initial state. */
export const EMPTY: FlowState = { stage: "empty" };

/** Apply an event; events that are not valid in the current stage leave it unchanged. */
export function reduce(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case "RESET":
      return EMPTY;
    case "CAPTURED":
      return { stage: "captured", source: action.source };
    case "EXTRACTED":
      return { stage: "extracted", source: action.source, reading: action.reading, hintFields: action.hintFields ?? [] };
    case "EDITED":
      return state.stage === "extracted" || state.stage === "confirmed" || state.stage === "matched"
        ? { stage: "extracted", source: state.source, reading: action.reading, hintFields: [] }
        : state;
    case "CONFIRMED":
      return state.stage === "extracted" ? { stage: "confirmed", source: state.source, reading: state.reading } : state;
    case "MATCHED":
      return state.stage === "confirmed" || state.stage === "matched" ? { stage: "matched", source: state.source, reading: state.reading } : state;
  }
}

/** The reading that may be matched, or null when the user has not confirmed it. */
export function matchableReading(state: FlowState): Reading | null {
  return state.stage === "confirmed" || state.stage === "matched" ? state.reading : null;
}

/** Payload form of a source ("scan" is reported as "photo"). */
export function entrySourceTag(source: Source): FlowEntrySource {
  return source.kind === "scan" ? "photo" : source.kind;
}

/** Entry source of the current reading, or null before anything was captured or typed. */
export function entrySourceOf(state: FlowState): FlowEntrySource | null {
  return state.stage === "empty" ? null : entrySourceTag(state.source);
}

/** Demo id of the current reading, if it came from the demo gallery. */
export function demoIdOf(state: FlowState): string | null {
  return state.stage !== "empty" && state.source.kind === "demo" ? state.source.demoId : null;
}
