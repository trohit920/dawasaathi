/**
 * @file sessionStorage adapter for the flow state (I/O). Nothing persists after the
 * tab closes; every access is wrapped because storage can be blocked or throw.
 */
import { EMPTY, type FlowState } from "./scan-state";

/** Storage key (versioned so a schema change starts fresh). */
export const FLOW_KEY = "dawasaathi.flow.v2";
const STAGES = new Set(["empty", "captured", "extracted", "confirmed", "matched"]);

/** Minimal storage interface (window.sessionStorage satisfies it). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The browser session store, or null when unavailable. */
export function browserStore(): KeyValueStore | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

const RELEASES = new Set(["IR", "SR", "ER", "PR", "CR", "MR", "DR_GR"]);

/** True for a plain object. */
function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Text or null. */
function isText(v: unknown): boolean {
  return v === null || typeof v === "string";
}

/** Structural check of one stored component. */
function isComponent(v: unknown): boolean {
  if (!isObject(v)) return false;
  const eq = v.eqTo;
  const eqOk = eq === null || (isObject(eq) && typeof eq.molecule === "string" && typeof eq.value === "string" && typeof eq.unit === "string");
  return typeof v.molecule === "string" && isText(v.saltForm) && typeof v.value === "string" && typeof v.unit === "string" && isText(v.perVolumeMl) && eqOk && typeof v.eqToChecked === "boolean" && typeof v.release === "string" && RELEASES.has(v.release);
}

/** Structural check of a stored Reading (session storage can be edited by hand). */
export function isReadingShape(v: unknown): boolean {
  if (!isObject(v) || !Array.isArray(v.components) || !isObject(v.price)) return false;
  const d = v.dosage;
  const dosageOk = d === null || (isObject(d) && typeof d.form === "string" && typeof d.filmCoated === "boolean");
  return v.components.every(isComponent) && dosageOk && typeof v.dosagePrinted === "string" && typeof v.isMedicinePack === "boolean" && typeof v.compositionPrinted === "boolean";
}

/** Structural check of a stored source (scan, typed, or demo with an id). */
export function isSourceShape(v: unknown): boolean {
  return isObject(v) && (v.kind === "scan" || v.kind === "typed" || (v.kind === "demo" && typeof v.demoId === "string"));
}

/** Result of reading the store: the state, and whether stored data was malformed. */
export interface LoadedFlow {
  readonly state: FlowState;
  readonly corrupt: boolean;
}

/** Load the flow state and report malformed stored data (which gives EMPTY). */
export function loadFlowChecked(store: KeyValueStore | null = browserStore()): LoadedFlow {
  let raw: string | null = null;
  try {
    raw = store?.getItem(FLOW_KEY) ?? null;
    const parsed = raw === null ? null : (JSON.parse(raw) as unknown);
    if (parsed === null) return { state: EMPTY, corrupt: false };
    const ok = isObject(parsed) && typeof parsed.stage === "string" && STAGES.has(parsed.stage) && (!("reading" in parsed) || isReadingShape(parsed.reading)) && (parsed.stage === "empty" || parsed.stage === "captured" || "reading" in parsed) && (parsed.stage === "empty" || isSourceShape(parsed.source));
    return ok ? { state: parsed as unknown as FlowState, corrupt: false } : { state: EMPTY, corrupt: true };
  } catch {
    return { state: EMPTY, corrupt: raw !== null };
  }
}

/** Load the flow state; malformed or missing data gives EMPTY. */
export function loadFlow(store: KeyValueStore | null = browserStore()): FlowState {
  return loadFlowChecked(store).state;
}

/** Save the flow state; failures are ignored (the flow still works in memory). */
export function saveFlow(state: FlowState, store: KeyValueStore | null = browserStore()): void {
  try {
    store?.setItem(FLOW_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: keep working in memory only.
  }
}
