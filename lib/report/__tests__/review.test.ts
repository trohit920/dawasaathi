/**
 * @file Weekly report review: reports received through the handler (memory adapter) are
 * listed newest first, filtered by --since, and rendered as a table in IST or JSON.
 */
import { Writable } from "node:stream";
import { expect, test } from "vitest";
import { MemoryRateLimiter } from "../../guard/rate-limit";
import { createLogger } from "../../observe/logger";
import { handleReport, REPORT_LIMITS } from "../handle-report";
import { formatReportJson, formatReportTable, parseSince, reportsSince } from "../review";
import { MemoryReportStore } from "../store";

const DAY = 86_400_000;
const T0 = Date.parse("2026-09-28T06:30:00Z");

/** Send reports through the real handler at given times into one memory store. */
async function received(): Promise<MemoryReportStore> {
  const store = new MemoryReportStore();
  const sink = new Writable({ write(_c, _e, cb): void { cb(); } });
  const bodies = [
    { at: T0, body: { resultKind: "MATCH", drugCodes: [1005, 1006], reason: "wrong-medicine", dataVersion: "20261004T151713Z", locale: "hi", source: "photo", note: "Strip said 650 mg, call 9876543210" } },
    { at: T0 + 5 * DAY, body: { resultKind: "KENDRA", drugCodes: [], storeCode: "PMBJK00802", reason: "kendra-closed-or-moved", dataVersion: "20261004T151713Z", locale: "en", source: "typed" } },
  ];
  for (const { at, body } of bodies) {
    const deps = { store, rateLimiter: new MemoryRateLimiter(() => at, REPORT_LIMITS), logger: createLogger({ component: "t", destination: sink }), salt: "s", now: () => at };
    await handleReport(new Request("http://x/api/report", { method: "POST", body: JSON.stringify(body) }), deps);
  }
  return store;
}

test("table lists newest first with IST time, codes or store code, and the scrubbed note", async () => {
  const table = formatReportTable(reportsSince(await (await received()).list(), null));
  const lines = table.split("\n");
  expect(lines[0]).toMatch(/^time \(IST\)\s+resultKind\s+reason\s+codes\s+dataVersion\s+locale\s+source\s+note$/u);
  expect(lines[1]).toContain("KENDRA");
  expect(lines[1]).toContain("PMBJK00802");
  expect(lines[2]).toContain("1005,1006");
  expect(lines[2]).toContain("28 Sept 2026, 12:00 pm");
  expect(table).toContain("Strip said 650 mg, call [removed]");
  expect(table).not.toContain("9876543210");
  expect(table).toContain("2 reports, 1 wrong-medicine");
});

test("--since filters by receive time; --json gives the records", async () => {
  const all = await (await received()).list();
  const since = parseSince("3d", T0 + 6 * DAY);
  expect(reportsSince(all, since).map((r) => r.resultKind)).toEqual(["KENDRA"]);
  expect(reportsSince(all, parseSince("2026-09-28", 0)).length).toBe(2);
  expect(JSON.parse(formatReportJson(reportsSince(all, since)))).toEqual([expect.objectContaining({ storeCode: "PMBJK00802", receivedAtUtc: "2026-10-03T06:30:00.000Z" })]);
});

test.each(["7", "yesterday", "2026-9-1", "99999d"])("--since %j is rejected", (value) => {
  expect(parseSince(value, T0)).toBeNull();
});

test("no reports", () => {
  expect(formatReportTable([])).toBe("No reports.\n");
});

test("R7-m5: a stored note with newlines or escapes cannot forge table rows or reach the terminal", () => {
  const table = formatReportTable([{ resultKind: "MATCH", drugCodes: [1], reason: "other", dataVersion: "unknown", locale: "en", source: "photo", note: "x\nMATCH  wrong-medicine\u001b[31m", receivedAtUtc: "2026-10-05T01:00:00.000Z" }]);
  expect(table.split("\n").filter((l) => l.includes("MATCH"))).toHaveLength(1);
  expect(table).not.toContain("\u001b");
});
