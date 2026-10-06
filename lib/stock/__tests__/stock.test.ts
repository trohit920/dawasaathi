/**
 * @file Stock availability (contract stock-availability.md): report schema, one report per
 * reporter per pair per day (409), per-install and per-IP limits, current-data checks,
 * 7- and 30-day boundaries, mixed reports, official over community, the stock line for
 * every tone, no personal data in storage, and Kendra ranking never using stock data.
 */
import { readFileSync } from "node:fs";
import { Writable } from "node:stream";
import { expect, test } from "vitest";
import { INSTALL_ID_HEADER } from "../../guard/install-header";
import { MemoryRateLimiter } from "../../guard/rate-limit";
import { createLogger } from "../../observe/logger";
import { stockLine } from "../display";
import { handleStockQuery, handleStockReport, STOCK_INSTALL_LIMITS, STOCK_IP_LIMITS, type StockDeps } from "../handle";
import { freshOfficial, NoOfficialStock, OFFICIAL_STOCK_MAX_AGE_HOURS, type OfficialStock, officialStockFromEnv } from "../official";
import { MemoryStockStore, MS_PER_DAY, STOCK_REPORT_TTL_DAYS } from "../store";
import { type StockSummary, summarise } from "../summary";

const NOW = Date.parse("2026-10-05T06:00:00Z");
const BODY = { storeCode: "PMBJK00802", drugCode: 23, found: true, dataVersion: "20261004T151713Z", locale: "hi" } as const;
const install = (n: number): Record<string, string> => ({ [INSTALL_ID_HEADER]: `install-${String(n).padStart(12, "0")}` });

/** Deps over a memory store with a clock the test can move. */
function deps(clock = { now: NOW }, official = NoOfficialStock): StockDeps & { store: MemoryStockStore } {
  const sink = new Writable({ write(_c, _e, cb): void { cb(); } });
  return {
    store: new MemoryStockStore(),
    official,
    data: { hasStore: (c) => c === "PMBJK00802" || c === "PMBJK04055", hasDrug: (d) => d === 23 || d === 417 },
    rateLimiter: new MemoryRateLimiter(() => clock.now, STOCK_INSTALL_LIMITS),
    ipRateLimiter: new MemoryRateLimiter(() => clock.now, STOCK_IP_LIMITS),
    logger: createLogger({ component: "t", destination: sink }),
    salt: "s",
    now: () => clock.now,
  };
}
const post = (body: unknown, headers: Record<string, string> = install(1)): Request => new Request("http://x/api/stock-report", { method: "POST", headers, body: JSON.stringify(body) });
const codeOf = async (r: Response): Promise<unknown> => ((await r.json()) as { code: unknown }).code;

test("a valid report is 202, and the same reporter, pair and day is 409", async () => {
  const d = deps();
  expect([(await handleStockReport(post(BODY), d)).status]).toEqual([202]);
  const again = await handleStockReport(post({ ...BODY, found: false }), d);
  expect([again.status, await codeOf(again)]).toEqual([409, "ALREADY_REPORTED_TODAY"]);
  expect((await handleStockReport(post({ ...BODY, drugCode: 417 }), d)).status).toBe(202);
  expect((await handleStockReport(post(BODY, install(2)), d)).status).toBe(202);
});

test("the next IST day the same reporter may report again", async () => {
  const clock = { now: NOW };
  const d = deps(clock);
  await handleStockReport(post(BODY), d);
  clock.now = NOW + MS_PER_DAY;
  expect((await handleStockReport(post(BODY), d)).status).toBe(202);
});

test.each([
  ["free text", { ...BODY, note: "the pharmacist was rude" }],
  ["a phone", { ...BODY, phone: "9876543210" }],
  ["a location", { ...BODY, lat: 31.7, lng: 76.7 }],
  ["a string drug code", { ...BODY, drugCode: "23" }],
  ["a bad locale", { ...BODY, locale: "fr" }],
  ["a store not in the data", { ...BODY, storeCode: "PMBJK99999" }],
  ["a drug not in the catalogue", { ...BODY, drugCode: 999 }],
  ["no found flag", { storeCode: "PMBJK00802", drugCode: 23, dataVersion: "unknown", locale: "en" }],
])("%s is 400 INVALID_STOCK_REPORT", async (_label, body) => {
  const d = deps();
  const r = await handleStockReport(post(body), d);
  expect([r.status, await codeOf(r)]).toEqual([400, "INVALID_STOCK_REPORT"]);
  expect(await d.store.listAll({}, NOW)).toEqual([]);
});

test("per-install limit is 10 a day; the per-IP ceiling caps rotating installs", async () => {
  const d = deps();
  const codes = [23, 417].flatMap((drug) => ["PMBJK00802", "PMBJK04055"].map((store) => ({ store, drug })));
  const statuses: number[] = [];
  for (let i = 0; i < 12; i += 1) {
    const pair = codes[i % codes.length] ?? { store: "PMBJK00802", drug: 23 };
    statuses.push((await handleStockReport(post({ ...BODY, storeCode: pair.store, drugCode: pair.drug }), d)).status);
  }
  expect(statuses.filter((s) => s === 429).length).toBe(2);
  const ip = { ...deps(), ipRateLimiter: new MemoryRateLimiter(() => NOW, { perMinute: 3, perDay: 3, prefix: "t" }) };
  const rotated: number[] = [];
  for (let i = 0; i < 4; i += 1) rotated.push((await handleStockReport(post(BODY, install(10 + i)), ip)).status);
  expect(rotated).toEqual([202, 202, 202, 429]);
});

test("production without Upstash is 503 STOCK_REPORTS_UNAVAILABLE", async () => {
  const r = await handleStockReport(post(BODY), { ...deps(), store: null });
  expect([r.status, await codeOf(r)]).toEqual([503, "STOCK_REPORTS_UNAVAILABLE"]);
});

test("storage holds only a found flag and a time: no install id, IP, or text", async () => {
  const d = deps();
  await handleStockReport(post(BODY, { ...install(7), "x-vercel-forwarded-for": "198.51.100.9" }), d);
  const stored = JSON.stringify(await d.store.listAll({}, NOW));
  expect(stored).not.toContain("install-000000000007");
  expect(stored).not.toContain("198.51.100.9");
  expect(JSON.parse(stored)).toEqual([{ storeCode: "PMBJK00802", drugCode: 23, entries: [{ found: true, atMs: NOW }] }]);
});

const at = (daysAgo: number, found: boolean) => ({ found, atMs: NOW - daysAgo * MS_PER_DAY });

test.each([
  [6.99, 1, "community-found"],
  [7, 0, "unknown"],
  [29.99, 0, "unknown"],
] as const)("a found report %f days old counts %i in the 7-day window (%s)", (days, count, tone) => {
  const s = summarise("PMBJK00802", 23, [at(days, true)], null, NOW);
  expect(s.community?.foundCount7d).toBe(count);
  expect(stockLine(s, new Date(NOW)).tone).toBe(tone);
});

test("reports expire after 30 days", async () => {
  const store = new MemoryStockStore();
  await store.add("PMBJK00802", 23, "a", at(STOCK_REPORT_TTL_DAYS, true));
  await store.add("PMBJK00802", 23, "b", at(STOCK_REPORT_TTL_DAYS - 0.01, false));
  expect(await store.entries("PMBJK00802", 23, NOW)).toEqual([at(STOCK_REPORT_TTL_DAYS - 0.01, false)]);
  expect(summarise("PMBJK00802", 23, [], null, NOW).community).toBeNull();
});

test("mixed reports in 7 days say so with both counts", () => {
  const line = stockLine(summarise("PMBJK00802", 23, [at(1, true), at(2, true), at(3, false)], null, NOW), new Date(NOW));
  expect(line).toEqual({ tone: "mixed", messageKey: "stock.mixed", params: { found: 2, notFound: 1, days: 7 }, followKey: "stock.check" });
});

const OFFICIAL: OfficialStock = { storeCode: "PMBJK00802", drugCode: 23, inStock: false, asOfUtc: "2026-10-04T10:00:00Z", source: "PMBI" };

test("official data overrides community reports and carries its date and source", () => {
  const line = stockLine(summarise("PMBJK00802", 23, [at(1, true), at(1, true)], OFFICIAL, NOW), new Date(NOW));
  expect(line).toEqual({ tone: "official-out", messageKey: "stock.official.out", params: { date: "4 Oct 2026" }, followKey: "stock.check" });
  expect(stockLine({ ...summarise("X", 1, [], { ...OFFICIAL, inStock: true }, NOW) }, new Date(NOW)).tone).toBe("official-in");
});

test.each<[string, StockSummary | null, string, Record<string, number>]>([
  ["no summary", null, "stock.unknown", {}],
  ["one found", summarise("X", 1, [at(1, true)], null, NOW), "stock.community.foundOne", { n: 1, days: 7 }],
  ["three found", summarise("X", 1, [at(1, true), at(2, true), at(3, true)], null, NOW), "stock.community.found", { n: 3, days: 7 }],
  ["not found today", summarise("X", 1, [at(0.1, false)], null, NOW), "stock.community.notFoundToday", { days: 0 }],
  ["not found yesterday", summarise("X", 1, [at(1.5, false)], null, NOW), "stock.community.notFoundYesterday", { days: 1 }],
  ["not found 4 days ago", summarise("X", 1, [at(4.2, false)], null, NOW), "stock.community.notFound", { days: 4 }],
])("stock line: %s", (_label, summary, key, params) => {
  const line = stockLine(summary, new Date(NOW));
  expect([line.messageKey, line.params]).toEqual([key, params]);
  expect(line.followKey).toBe(key === "stock.unknown" ? null : "stock.check");
});

test("official entries older than 48 h, or for other pairs, are ignored; the feed is off without permission", () => {
  const old = { ...OFFICIAL, asOfUtc: new Date(NOW - (OFFICIAL_STOCK_MAX_AGE_HOURS + 1) * 3_600_000).toISOString() };
  expect(freshOfficial([OFFICIAL, old, { ...OFFICIAL, drugCode: 99 }], ["PMBJK00802"], [23], NOW)).toEqual([OFFICIAL]);
  expect(officialStockFromEnv({ OFFICIAL_STOCK_URL: "https://feed" })).toBe(NoOfficialStock);
  expect(officialStockFromEnv({ OFFICIAL_STOCK_URL: "https://feed", DATA_PERMISSION_GRANTED: "true" })).not.toBe(NoOfficialStock);
});

test("GET /api/stock: one summary per pair, cached 5 minutes, malformed queries 400", async () => {
  const d = deps(undefined, { lookup: () => Promise.resolve([OFFICIAL]) });
  await handleStockReport(post(BODY), d);
  const r = await handleStockQuery(new Request("http://x/api/stock?store=PMBJK00802,PMBJK04055&drug=23"), d);
  expect(r.headers.get("cache-control")).toBe("public, max-age=300");
  const body = (await r.json()) as StockSummary[];
  expect(body.map((s) => [s.storeCode, s.official?.inStock ?? null, s.community?.foundCount7d ?? null])).toEqual([["PMBJK00802", false, 1], ["PMBJK04055", null, null]]);
  for (const q of ["store=&drug=1", "store=A&drug=x", `store=${Array.from({ length: 11 }, (_, i) => `S${String(i)}`).join(",")}&drug=1`, "store=A&drug=1,2,3,4,5,6"]) {
    expect((await handleStockQuery(new Request(`http://x/api/stock?${q}`), d)).status).toBe(400);
  }
});

test("Kendra ranking never uses stock data", () => {
  for (const file of ["../../kendra/rank.ts", "../../kendra/lookup.ts", "../../kendra/geo.ts", "../../kendra/shards.ts"]) {
    expect(readFileSync(new URL(file, import.meta.url), "utf8")).not.toMatch(/stock\//u);
  }
});

test("stock:list table: counts per pair and the --since filter", async () => {
  const { formatStockTable, stockRowsSince } = await import("../review");
  const pairs = [{ storeCode: "PMBJK00802", drugCode: 23, entries: [at(10, true), at(1, false), at(2, true)] }];
  const table = formatStockTable(stockRowsSince(pairs, NOW - 7 * MS_PER_DAY));
  expect(table.split("\n")[1]).toMatch(/^PMBJK00802\s+23\s+1\s+1\s+4 Oct 2026/u);
  expect(formatStockTable(stockRowsSince(pairs, NOW))).toBe("No stock reports.\n");
});
