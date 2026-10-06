/**
 * @file Typed entry as a first-class flow source: same confirm gate, payload tags (pure).
 */
import { expect, test } from "vitest";
import { comp, strip } from "../../match/__tests__/helpers";
import { readingFromExtraction } from "../../match/reading";
import { EMPTY, entrySourceOf, entrySourceTag, type FlowAction, type FlowState, matchableReading, reduce, type Source } from "../scan-state";
import { FLOW_KEY, type KeyValueStore, loadFlowChecked, saveFlow } from "../session-store";

const READING = readingFromExtraction(strip([comp("Metformin", "hydrochloride", "500", "mg")])).reading;
const TYPED: Source = { kind: "typed" };
const run = (...actions: FlowAction[]): FlowState => actions.reduce(reduce, EMPTY);

test.each<[Source, string]>([
  [{ kind: "scan" }, "photo"],
  [{ kind: "typed" }, "typed"],
  [{ kind: "demo", demoId: "03" }, "demo"],
])("source %j is reported as %s", (source, tag) => {
  expect(entrySourceTag(source)).toBe(tag);
  expect(entrySourceOf(run({ type: "EXTRACTED", source, reading: READING }))).toBe(tag);
});

test("nothing captured has no entry source", () => {
  expect(entrySourceOf(EMPTY)).toBeNull();
});

test("a typed reading goes through the same confirm gate before it can be matched", () => {
  const typed = run({ type: "EXTRACTED", source: TYPED, reading: READING });
  expect(matchableReading(typed)).toBeNull();
  expect(reduce(typed, { type: "MATCHED" }).stage).toBe("extracted");
  const confirmed = reduce(typed, { type: "CONFIRMED" });
  expect(matchableReading(confirmed)).toEqual(READING);
  expect(entrySourceOf(reduce(confirmed, { type: "EDITED", reading: READING }))).toBe("typed");
});

test("a typed flow survives the session store round trip", () => {
  const data: Record<string, string> = {};
  const store: KeyValueStore = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { Reflect.deleteProperty(data, k); } };
  saveFlow(run({ type: "EXTRACTED", source: TYPED, reading: READING }, { type: "CONFIRMED" }), store);
  expect(data[FLOW_KEY]).toContain("\"typed\"");
  const loaded = loadFlowChecked(store);
  expect(loaded.corrupt).toBe(false);
  expect(entrySourceOf(loaded.state)).toBe("typed");
});

test.each([{ kind: "x" }, { kind: "demo" }, null, "typed"])("a tampered stored source %j is reported as corrupt", (source) => {
  const data: Record<string, string> = { [FLOW_KEY]: JSON.stringify({ stage: "captured", source }) };
  const store: KeyValueStore = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { Reflect.deleteProperty(data, k); } };
  expect(loadFlowChecked(store)).toEqual({ state: EMPTY, corrupt: true });
});
