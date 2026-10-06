/**
 * @file Stock API on the built production server (no Upstash in tests): reports fail
 * closed with 503, GET answers with official null and community null under a 5-minute
 * cache, and bad queries are refused. Accept, 409 and limits are covered in-process by
 * lib/stock/__tests__/stock.test.ts.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const STATES = "public/data/kendras/states";
const STORE = (JSON.parse(readFileSync(join(STATES, readdirSync(STATES)[0] ?? ""), "utf8")) as { code: string }[])[0]?.code ?? "";
const DRUG = (JSON.parse(readFileSync("public/data/catalogue.json", "utf8")) as { products: { drugCode: number }[] }).products[0]?.drugCode ?? 0;

test("production without Upstash: reports fail closed (503), GET still answers with no community data", async ({ request }, info) => {
  const headers = { "content-type": "application/json", "x-dawasaathi-install": `e2e-stock-${info.project.name}-0000` };
  const body = { storeCode: STORE, drugCode: DRUG, found: true, dataVersion: "unknown", locale: "en" };
  const post = await request.post("/api/stock-report", { headers, data: body });
  expect([post.status(), await post.json()]).toEqual([503, { code: "STOCK_REPORTS_UNAVAILABLE" }]);
  const summary = await request.get(`/api/stock?store=${STORE}&drug=${String(DRUG)}`);
  expect(summary.headers()["cache-control"]).toBe("public, max-age=300");
  expect(await summary.json()).toEqual([{ storeCode: STORE, drugCode: DRUG, official: null, community: null }]);
  expect((await request.get("/api/stock?store=&drug=1")).status()).toBe(400);
});
