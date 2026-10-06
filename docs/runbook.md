# DawaSaathi runbook

Who uses this: the person on call for the production deployment. Times are IST. All commands
run from a checkout with the production environment pulled (`npx vercel pull --environment=production`)
unless a step says otherwise.

## 1. What is monitored, and the alert thresholds

| Signal | Source | Threshold | Action |
| --- | --- | --- | --- |
| Site up | Uptime check: `GET /en`, every 5 min, from 2 regions | 2 consecutive failures | Page. Go to section 3 |
| App health | Uptime check: `GET /api/health`, every 5 min | HTTP 503 (`status: "down"`, no catalogue): 2 in a row | Page. Section 3 (the deploy shipped without data) |
| Degraded | `/api/health` JSON | `status: "degraded"` for over 30 min | Notify. Read `scan` and `data.freshness` |
| Scan guard alive | Synthetic `POST /api/scan` with no consent header, every 15 min | Expect 400 `CONSENT_REQUIRED`. A 503 means a guard store is down; a 429 means the checker's own limit | Notify on the first 503 |
| Server errors | Vercel log drain (pino JSON) | `level >= 50`: more than 20 in 5 min | Page |
| Client errors | Log event `client.error` | More than 50 in 15 min, or more than 20 from one `route` in 15 min | Page. Check the `buildId`: a new build means roll back (section 4) |
| Store down | Events `report.unavailable`, guard "failing closed" | Any | Notify. Check Upstash status |
| Budget reached | Event `scan.budget_exceeded` | Any. Before 18:00 IST it means demand is above the cap | Notify. Section 6 |
| Spend | Sum of `costUsd` in `scan.extracted` per IST day | Over 80% of `DAILY_BUDGET_USD` | Notify |
| Read quality | `scan.extracted` with `status != "ok"` | Over 30% across at least 20 scans in 1 h | Notify. The model or photos have changed |
| Latency | `latencyMs` in `scan.extracted` | p95 over 20 s for 1 h | Notify |
| Wrong medicine | Event `report.received` with `reason: "wrong-medicine"` | Any | Notify at once. Section 8 |

Set up the uptime checks and log alerts on the free tier of an external service (for example Better
Stack or Axiom with a Vercel log drain). Nothing in the app depends on that service. Logs never contain
images, readings, notes, IPs or install ids: the server logs only event names, codes, counts,
costs and the error class name, route pattern and build id from the PII-free client beacon.

## 2. Switches

| Switch | Effect | How | Takes effect |
| --- | --- | --- | --- |
| Runtime kill switch | Photo reading off. Scans answer 503 `EXTRACTION_UNAVAILABLE`, and typed entry and the demo keep working | `npm run ops:kill-switch -- on` (and `off`, `status`). It sets the Upstash key `flag:scan_disabled` | Next request. If Upstash is unreachable, scans are also off (fail closed) |
| `SCAN_DISABLED=1` | Same, for the deploy | Set it in Vercel project settings, then redeploy (`npx vercel redeploy <production url>`) | After the redeploy |
| `DAILY_BUDGET_USD` | Daily API spend cap (IST day). Over the cap, scans fall back to the demo | Vercel env, then redeploy | After the redeploy |

## 3. Incident: site down or broken
1. Confirm with `curl -fsS https://<domain>/api/health` and open `/en` on a phone.
2. If the last deploy is the likely cause (a new `buildId` in client errors, or a failure started at a deploy): roll back now (section 4) and investigate afterwards.
3. If health is `down` (no catalogue), the build shipped without data. Roll back.
4. If photo reading is the problem (errors in `/api/scan` only), turn on the kill switch. The rest of the app keeps working.
5. Write a short incident note (time, impact, cause, fix) in the repository's issues. Never include personal data.

## 4. Rollback (code and data together)
Data ships inside the deployment (public/data), so a rollback restores both the code and the data that went with it.
- Dashboard: Project, Production Deployment tile, **Instant Rollback**. Choose the deployment, then **Confirm Rollback**.
- CLI: `npx vercel rollback <previous production deployment url>`. Check with `npx vercel rollback status`.
- Plan limits: Hobby can roll back only to the immediately previous production deployment. Pro can roll back to any deployment that was ever production.
- Environment variables are not rolled back: the old build keeps the values it was built with.
- After a rollback, Vercel stops auto-assigning production domains. When the fix is ready, deploy it through the deploy workflow, then `npx vercel promote <url>` (or **Undo Rollback**) to restore normal behaviour.

## 5. Data rollback without a code rollback
For a bad data refresh where the code is fine:
1. Find the last good snapshot id. The deployment's `/api/health` gives `data.snapshotId`, and old builds' `build-report.json` show theirs.
2. Locally, move the newer snapshot directories out of `data/snapshots/` so the good one is the newest. Run `npm run data:build`, then `npm run check` and `npm run check:deploy`.
3. Deploy with `npx vercel build --prod` and then `npx vercel deploy --prebuilt --prod`, or with the deploy workflow once the cache holds the good snapshot.
4. Record which snapshot was withdrawn and why. If it was a source error, tell PMBI.

## 6. Budget runaway or abuse
1. Look at spend (the sum of `costUsd` today), `scan.budget_exceeded`, and the 429 rate.
2. If spend is rising unexpectedly, turn on the kill switch first, then investigate.
3. If the Anthropic key may have leaked: rotate it in the Anthropic console, set the new key in Vercel, redeploy, then revoke the old key.
4. Limits per client: 5 scans a minute and 30 a day per install id plus IP, with a ceiling per IP of 60 a minute and 600 a day. The cap applies to everyone together. Raising `DAILY_BUDGET_USD` is an owner decision.
5. The budget reservation is 3 times the measured mean cost once 20 scans are measured. Before that it is the worst case. Every scan logs `costUsd` and `reservedUsd`.

## 7. Data refresh (monthly) and data age
- Cadence: on the 1st of every month (owner: the project maintainer). Run the deploy workflow. It fetches, validates, runs the price-drift gate and all checks, and waits for approval.
- Data age rules (`lib/data/freshness.ts`):
  - `STALE_BANNER_DAYS = 45`: the app shows "Prices are from <date>, <n> days ago. They may have changed."
  - `DROP_PERCENT_DAYS = 120`: the app shows no saving percentage or bars anywhere. Prices stay, dated.
  - `npm run check:deploy` refuses a deploy with data aged 120 days or more.
- Price-drift gate: `npm run data:drift-gate` writes `drift.json` into the new snapshot. Every product whose MRP moved more than 50%, or whose unit size changed, needs an ack in `data/acks/<snapshot>.json` (see data/acks/README.md).
- Vanished Kendras are listed in `drift.json` and in `kendras/build-report.json`. The app lists them under their PIN as possibly closed, with no distance.

## 8. Weekly report review (every Monday, 30 minutes)
1. Run `npm run reports:list -- --since 7d` with the production Upstash variables set (`npx vercel env pull`, then export them). Add `--json` for a file.
2. Each row shows the time (IST), the result kind, the reason, the drug codes or store code, the data version, the locale, the source and the scrubbed note.
3. Handling by reason:
   - **wrong-medicine.** Treat it as a safety incident.
     1. Reproduce it the same day. Build the data version from the report (section 5), then feed the composition, as it reads on the strip, to `npm run match:cli -- --confirm-path` (JSONL on stdin: one `{"id", "extraction"}` object per line). Check whether it returns the reported drug codes.
     2. If the match is wrong, turn on the kill switch (`npm run ops:kill-switch -- on`) so photo reading stops while typed entry stays up. If the typed path is affected too, roll back (section 4) or withdraw the data (section 5).
     3. Fix the cause in `lib/match` or the vocabulary, and add a regression test that fails before the fix. Run `npm run check` and `npm run test:data`.
     4. Deploy through the workflow, turn the kill switch off, and record the incident (no personal data).
   - **wrong-price.** Compare with the official product list for that data version. If the source is wrong, tell PMBI. If our pricing is wrong, fix it and add a test.
   - **kendra-closed-or-moved / wrong-location.** Check the store code on the official locator. A wrong position is handled by the B1 checks or by a manual entry in the next build. Report closures to PMBI.
   - **translation.** Pass it to the language reviewer for that locale.
   - **other.** Read it and file an issue if it is actionable.
4. Reports are kept in a capped list of 10,000, newest first. Export with `--json` before the list fills.

## 8a. Stock reports (community "they had it / they did not")
- Review weekly, with the report review: `npm run stock:list -- --since 7d`. Filter with `--store PMBJK00802` and `--drug 23`. The Upstash variables must be set.
- **Signs of abuse:** many not-found reports for one Kendra across many drugs in one day (a competitor or a grudge), or counts that jump past what a Kendra could serve.
- **Removing abuse:** `npm run stock:clear -- --store PMBJK00802 [--drug 23]` removes those reports at once. Write the action in the incident log, with no personal data.
- Reports are labels only. They never change Kendra order. They expire on their own after 30 days.
- An official PMBI feed (docs/stock.md) overrides them whenever it is configured.

## 9. Takedown (PMBI or rights-holder request)
1. Acknowledge through the grievance contact (`GRIEVANCE_CONTACT`) within the published response time.
2. To remove the official data: set `vars.DATA_PERMISSION_GRANTED` to anything but `true`. This stops all data deploys. Then deploy a build made with no snapshot: `npm run data:build` without `data/snapshots` writes empty Kendra and PIN files and a fixture-only catalogue. Check the result on a preview before promoting it. Turn on the kill switch.
3. Record what was removed and when.

## 10. Deploys
Use only the `deploy` workflow (manual dispatch, then approval in the `production` environment). It refuses to run unless PMBI permission is recorded. Its gates are fetch, validate, the drift gate, all checks, `vercel build`, and `npm run check:deploy` (grievance contact, Upstash, salt, permission, data age). It deploys the prebuilt output and smoke-checks `/api/health`.
