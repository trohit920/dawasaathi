/**
 * @file Report endpoint: contract statuses, strict schema, note scrubbing, rate limit,
 * fail-closed storage, and logs that never carry the note.
 */
import { Writable } from "node:stream";
import { expect, test } from "vitest";
import { INSTALL_ID_HEADER } from "../../guard/install-header";
import { MemoryRateLimiter } from "../../guard/rate-limit";
import { createLogger } from "../../observe/logger";
import { buildReportDeps } from "../deps";
import { handleReport, MAX_REPORT_BYTES, REPORT_IP_LIMITS, REPORT_LIMITS, type ReportDeps } from "../handle-report";
import { parseReport, scrubNote, SCRUBBED } from "../schema";
import { FileReportStore, MAX_REPORTS_PER_DAY, MemoryReportStore, type ReportStore, ReportStoreError, reportDayKey, UpstashReportStore } from "../store";

const VALID = { resultKind: "MATCH", drugCodes: [1005], reason: "wrong-price", dataVersion: "20261004T151713Z", locale: "hi", source: "typed" } as const;
const NOW = Date.parse("2026-10-05T06:00:00Z");

/** Deps with a memory store and captured log lines. */
function deps(store: ReportStore | null = new MemoryReportStore()): { deps: ReportDeps; logs: string[] } {
  const logs: string[] = [];
  const stream = new Writable({ write(chunk: Buffer, _e, cb): void { logs.push(chunk.toString("utf8")); cb(); } });
  return { deps: { store, rateLimiter: new MemoryRateLimiter(() => NOW, REPORT_LIMITS), logger: createLogger({ component: "test", destination: stream }), salt: "s", now: () => NOW }, logs };
}

const post = (body: unknown, headers: Record<string, string> = {}): Request => new Request("http://localhost/api/report", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
const codeOf = async (r: Response): Promise<unknown> => ((await r.json()) as { code: unknown }).code;

test("a valid report is stored with a receive time and answered 202", async () => {
  const store = new MemoryReportStore();
  const response = await handleReport(post({ ...VALID, note: "Price on strip is 32" }), deps(store).deps);
  expect(response.status).toBe(202);
  expect(await codeOf(response)).toBe("REPORT_RECEIVED");
  expect(store.reports).toEqual([{ ...VALID, drugCodes: [1005], note: "Price on strip is 32", receivedAtUtc: "2026-10-05T06:00:00.000Z" }]);
});

test.each([
  ["unknown field", { ...VALID, image: "data:..." }],
  ["composition text", { ...VALID, composition: "Paracetamol 500 mg" }],
  ["bad kind", { ...VALID, resultKind: "MAYBE" }],
  ["bad locale", { ...VALID, locale: "fr" }],
  ["bad version", { ...VALID, dataVersion: "latest" }],
  ["too many codes", { ...VALID, drugCodes: Array.from({ length: 11 }, (_, i) => i + 1) }],
  ["note too long", { ...VALID, note: "x".repeat(501) }],
  ["bad store code", { ...VALID, resultKind: "KENDRA", storeCode: "PMBJK 008/02" }],
  ["not json", "{not json"],
])("%s is 400 INVALID_REPORT and nothing is stored", async (_label, body) => {
  const store = new MemoryReportStore();
  const response = await handleReport(post(body), deps(store).deps);
  expect([response.status, await codeOf(response)]).toEqual([400, "INVALID_REPORT"]);
  expect(store.reports).toEqual([]);
});

test("an oversized body is refused before parsing", async () => {
  const response = await handleReport(post(JSON.stringify({ ...VALID, pad: "x".repeat(MAX_REPORT_BYTES) })), deps().deps);
  expect(response.status).toBe(400);
});

test.each([
  ["call me on +91 98765 43210 please", `call me on ${SCRUBBED} please`],
  ["mail ravi.k@example.in", `mail ${SCRUBBED}`],
  ["aadhaar 1234 5678 9012", `aadhaar ${SCRUBBED}`],
  ["१२३४५६७८९० Devanagari digits", `${SCRUBBED} Devanagari digits`],
  ["strip says 500 mg, MRP 32.50", "strip says 500 mg, MRP 32.50"],
  ["batch 2026-10-05", "batch 2026-10-05"],
])("scrubNote(%j)", (note, expected) => {
  expect(scrubNote(note)).toBe(expected);
});

test("an empty note is dropped; a note that is only contact details becomes the marker", () => {
  expect(parseReport({ ...VALID, note: "   " })).toEqual(VALID);
  expect(parseReport({ ...VALID, note: "9876543210" })).toEqual({ ...VALID, note: SCRUBBED });
});

test("the log line never carries the note", async () => {
  const { deps: d, logs } = deps();
  await handleReport(post({ ...VALID, note: "secret words here" }), d);
  expect(logs.join("")).not.toContain("secret");
  expect(logs.join("")).toContain("report.received");
});

test("the 4th report in a minute from one install is 429; another install is not limited", async () => {
  const { deps: d } = deps();
  const install = { [INSTALL_ID_HEADER]: "i".repeat(20) };
  const statuses: number[] = [];
  for (let i = 0; i < 4; i += 1) statuses.push((await handleReport(post(VALID, install), d)).status);
  expect(statuses).toEqual([202, 202, 202, 429]);
  expect((await handleReport(post(VALID, { [INSTALL_ID_HEADER]: "j".repeat(20) }), d)).status).toBe(202);
});

test("no store (production without Upstash) is 503 REPORTS_UNAVAILABLE", async () => {
  const response = await handleReport(post(VALID), deps(null).deps);
  expect([response.status, await codeOf(response)]).toEqual([503, "REPORTS_UNAVAILABLE"]);
  expect(buildReportDeps({ NODE_ENV: "production" }).store).toBeNull();
  expect(buildReportDeps({ NODE_ENV: "development" }).store).toBeInstanceOf(FileReportStore);
  expect(buildReportDeps({ NODE_ENV: "test" }).store).toBeInstanceOf(MemoryReportStore);
});

test("a store failure is 503, not 500", async () => {
  const failing: ReportStore = { save: () => Promise.reject(new ReportStoreError("REPORTS_UNAVAILABLE", "down")), list: () => Promise.resolve([]) };
  expect((await handleReport(post(VALID), deps(failing).deps)).status).toBe(503);
});

test.each([
  ["mail रवि@उदाहरण.भारत please", `mail ${SCRUBBED} please`],
  ["ravi at gmail dot com", SCRUBBED],
  ["ravi (at) gmail (dot) co (dot) in", SCRUBBED],
  ["ravi [at] example [dot] in thanks", `${SCRUBBED} thanks`],
  ["১২৩৪৫৬৭৮৯০ Bengali digits", `${SCRUBBED} Bengali digits`],
  ["௧௨௩௪௫௬௭௮௯௦", SCRUBBED],
  ["price at the shop is 40", "price at the shop is 40"],
])("R7-m3 scrubNote(%j)", (note, expected) => {
  expect(scrubNote(note)).toBe(expected);
});

test("R7-m5: control and bidi characters are removed from notes; ZWJ/ZWNJ kept", () => {
  expect(scrubNote("line one\nFAKE ROW\u001b[2J‮evil")).toBe("line one FAKE ROW [2J evil");
  expect(scrubNote("क्‍ष")).toBe("क्‍ष");
});

test("R7-M2: rotating install ids from one IP hits the per-IP ceiling", async () => {
  const { deps: d } = deps();
  const capped = { ...d, ipRateLimiter: new MemoryRateLimiter(() => NOW, REPORT_IP_LIMITS) };
  const statuses: number[] = [];
  for (let i = 0; i < REPORT_IP_LIMITS.perMinute + 1; i += 1) statuses.push((await handleReport(post(VALID, { [INSTALL_ID_HEADER]: `install-${String(i).padStart(12, "0")}` }), capped)).status);
  expect(statuses.filter((s) => s === 202)).toHaveLength(REPORT_IP_LIMITS.perMinute);
  expect(statuses[statuses.length - 1]).toBe(429);
  expect(buildReportDeps({ NODE_ENV: "test" }).ipRateLimiter).toBeDefined();
});

test("R7-M2: Upstash reports are kept per IST day, so a flood on one day cannot evict another day", async () => {
  const lists = new Map<string, string[]>();
  const fake = {
    lpush: (k: string, v: string) => { lists.set(k, [v, ...(lists.get(k) ?? [])]); return Promise.resolve(1); },
    ltrim: (k: string, start: number, stop: number) => { lists.set(k, (lists.get(k) ?? []).slice(start, stop + 1)); return Promise.resolve("OK"); },
    expire: () => Promise.resolve(1),
    lrange: (k: string) => Promise.resolve(lists.get(k) ?? []),
  };
  let now = Date.parse("2026-10-04T06:00:00Z");
  const store = new UpstashReportStore(fake as unknown as ConstructorParameters<typeof UpstashReportStore>[0], () => now);
  await store.save({ ...VALID, drugCodes: [1005], receivedAtUtc: "2026-10-04T06:00:00.000Z" });
  now = Date.parse("2026-10-05T06:00:00Z");
  for (let i = 0; i < MAX_REPORTS_PER_DAY + 5; i += 1) await store.save({ ...VALID, drugCodes: [1005], reason: "other", receivedAtUtc: "2026-10-05T06:00:00.000Z" });
  expect(lists.get(reportDayKey("2026-10-05"))).toHaveLength(MAX_REPORTS_PER_DAY);
  const all = await store.list();
  expect(all.filter((r) => r.reason === "wrong-price")).toHaveLength(1);
});
