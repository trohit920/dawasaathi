# Stock availability

DawaSaathi never invents stock. With no data, it shows "Stock not guaranteed. Check before you travel."
Kendras are always ordered by straight-line distance, and stock is shown as a label only.

## 1. Official PMBI feed (off until PMBI provides it)
- Module: `lib/stock/official.ts`. The shipped default is `NoOfficialStock`, which returns nothing.
- It is enabled only when **both** of these hold:
  - `OFFICIAL_STOCK_URL` is set (with `OFFICIAL_STOCK_TOKEN`, if PMBI issues one);
  - `DATA_PERMISSION_GRANTED=true`.
- Adapter contract (`HttpOfficialStock`):
  - The request is `GET <OFFICIAL_STOCK_URL>?stores=PMBJK00802,PMBJK04055&drugs=23,417`, with `Authorization: Bearer <token>`.
  - The response is a JSON array of `{ storeCode, drugCode, inStock, asOfUtc }`, where `asOfUtc` is ISO-8601 UTC.
  - Entries older than `OFFICIAL_STOCK_MAX_AGE_HOURS` (48) are ignored, as are entries dated in the future.
  - Any error or malformed reply means no official data. It never falls back to a guess.
- Official data always outranks community reports. It is shown as "In stock as of <date> (source: PMBI)".
- **Business phone:** `KendraResult.businessPhone` is always `null` in shipped data.
  - It may be filled only from a source PMBI approves in writing, for example a business-contact column in an official list.
  - It must be filled at data build time, never from user input.
  - The UI shows "Call this Kendra" only when it is non-null.

## 2. Community reports
- `POST /api/stock-report` takes `{ storeCode, drugCode, found, dataVersion, locale }` (strict). Replies:
  - 202 `STOCK_REPORT_RECEIVED`;
  - 400 `INVALID_STOCK_REPORT` (unknown store or drug, or any extra field);
  - 409 `ALREADY_REPORTED_TODAY`;
  - 429;
  - 503 in production without Upstash.
- Limits:
  - one report per reporter per (store, drug) per IST day;
  - 10 a day per install;
  - 100 a day per IP.
- The reporter is reduced to a salted daily hash. It is used only for the one-a-day rule and expires after 2 days.
- What is stored: per (store, drug), a sorted set of `found` flags and times. They expire after `STOCK_REPORT_TTL_DAYS` (30).
- What is never stored: an install id, IP, text, name, phone or location.
- `GET /api/stock?store=A,B&drug=1,2` (at most 10 stores and 5 drugs) returns one summary per pair, with `Cache-Control: public, max-age=300`.
  - `community` is null below `STOCK_MIN_REPORTS` (1).
- Display: `lib/stock/display.ts` `stockLine()`. Reports from the last 7 days decide the line, and every line except "unknown" adds "Check before you travel."

## 3. Moderation
See docs/runbook.md, "Stock reports".
