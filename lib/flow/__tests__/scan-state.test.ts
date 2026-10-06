/**
 * @file Flow state machine and session store tests (confirm-before-match gate).
 */
import { expect, test } from "vitest";
import { comp, strip } from "../../match/__tests__/helpers";
import { readingFromExtraction } from "../../match/reading";
import { demoIdOf, EMPTY, type FlowAction, type FlowState, matchableReading, reduce } from "../scan-state";
import { FLOW_KEY, type KeyValueStore, loadFlow, loadFlowChecked, saveFlow } from "../session-store";

const READING = readingFromExtraction(strip([comp("Paracetamol", null, "500", "mg")])).reading;
const DEMO = { kind: "demo", demoId: "01" } as const;
const run = (...actions: FlowAction[]): FlowState => actions.reduce(reduce, EMPTY);

test("nothing is matchable before confirmation", () => {
  expect(matchableReading(run({ type: "CAPTURED", source: DEMO }))).toBeNull();
  expect(matchableReading(run({ type: "EXTRACTED", source: DEMO, reading: READING }))).toBeNull();
});

test("confirm makes the reading matchable, then matched", () => {
  const confirmed = run({ type: "EXTRACTED", source: DEMO, reading: READING }, { type: "CONFIRMED" });
  expect(confirmed.stage).toBe("confirmed");
  expect(matchableReading(confirmed)).toEqual(READING);
  expect(reduce(confirmed, { type: "MATCHED" }).stage).toBe("matched");
});

test.each<[string, FlowAction[], string]>([
  ["confirm without extraction is ignored", [{ type: "CONFIRMED" }], "empty"],
  ["match without confirmation is ignored", [{ type: "EXTRACTED", source: DEMO, reading: READING }, { type: "MATCHED" }], "extracted"],
  ["editing a confirmed reading requires confirming again", [{ type: "EXTRACTED", source: DEMO, reading: READING }, { type: "CONFIRMED" }, { type: "EDITED", reading: READING }], "extracted"],
  ["edit before extraction is ignored", [{ type: "EDITED", reading: READING }], "empty"],
  ["reset clears", [{ type: "EXTRACTED", source: DEMO, reading: READING }, { type: "RESET" }], "empty"],
])("%s", (_label, actions, stage) => {
  expect(run(...actions).stage).toBe(stage);
});

test("demo id is tracked", () => {
  expect(demoIdOf(run({ type: "EXTRACTED", source: DEMO, reading: READING }))).toBe("01");
  expect(demoIdOf(run({ type: "EXTRACTED", source: { kind: "scan" }, reading: READING }))).toBeNull();
});

/** In-memory store for tests. */
function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { Reflect.deleteProperty(data, k); } };
}

test("session store round-trips and survives bad data", () => {
  const store = memoryStore();
  const state = run({ type: "EXTRACTED", source: DEMO, reading: READING }, { type: "CONFIRMED" });
  saveFlow(state, store);
  expect(loadFlow(store)).toEqual(state);
  expect(loadFlow(memoryStore({ [FLOW_KEY]: "{bad" }))).toEqual(EMPTY);
  expect(loadFlow(memoryStore({ [FLOW_KEY]: JSON.stringify({ stage: "hacked" }) }))).toEqual(EMPTY);
  expect(loadFlow(null)).toEqual(EMPTY);
  const throwing: KeyValueStore = { getItem: () => { throw new TypeError("blocked"); }, setItem: () => { throw new TypeError("full"); }, removeItem: () => undefined };
  expect(loadFlow(throwing)).toEqual(EMPTY);
  expect(() => { saveFlow(state, throwing); }).not.toThrow();
});

test.each([
  ["garbage reading", JSON.stringify({ stage: "confirmed", source: { kind: "scan" }, reading: { components: "x" } })],
  ["reading missing", JSON.stringify({ stage: "confirmed", source: { kind: "scan" } })],
  ["unknown release", JSON.stringify({ stage: "extracted", source: { kind: "scan" }, hintFields: [], reading: { ...READING, components: [{ ...READING.components[0], release: "XX" }] } })],
  ["not JSON", "{oops"],
])("a tampered session (%s) is reported as corrupt and gives EMPTY", (_label, raw) => {
  const store: KeyValueStore = { getItem: () => raw, setItem: () => undefined, removeItem: () => undefined };
  expect(loadFlowChecked(store)).toEqual({ state: EMPTY, corrupt: true });
});

test("a valid stored reading is not corrupt", () => {
  const raw = JSON.stringify({ stage: "confirmed", source: DEMO, reading: READING });
  const store: KeyValueStore = { getItem: () => raw, setItem: () => undefined, removeItem: () => undefined };
  expect(loadFlowChecked(store).corrupt).toBe(false);
});
