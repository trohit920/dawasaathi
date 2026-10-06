# DawaSaathi

DawaSaathi is an open-source engineering prototype. It explores one question: can a phone
go from a **photo** of an Indian medicine strip to the **exact** Jan Aushadhi generic, safely,
and say plainly when it is not sure? It is meant to complement the official
Jan Aushadhi Sugam app, not to replace it.

Author: Rohit Thakur ([GitHub](https://github.com/trohit920)). Repository:
[`github.com/trohit920/dawasaathi`](https://github.com/trohit920/dawasaathi).

> Independent project, not affiliated with PMBI or the Government of India.
> Confirm with your doctor or pharmacist before switching.

**There is no live app.** It stays unpublished until PMBI grants permission to reuse the
official lists ([docs/permission-email.md](docs/permission-email.md)). You can run it
locally from data you fetch yourself (see "Run locally").

## How this relates to Jan Aushadhi Sugam

PMBI's official app, **Jan Aushadhi Sugam** (also available in UMANG), already covers a lot of
ground:
- generic medicine search with prices;
- an "Other Brands" comparison showing MRP and the saving per tablet;
- a Kendra locator by name, city or PIN code, with directions and contact details;
- voice search and a choice of languages.

If you want to look up a generic or find a Kendra today, use Sugam.

DawaSaathi explores a narrower step that sits next to it. It starts from a photo of the
strip in your hand, reads the label, asks you to confirm the reading, and only then looks for
a generic with an identical composition. When anything differs or cannot be checked, it
refuses rather than suggesting something close.

## What's different

- **Photo first, then you confirm.** An AI model reads the label text into a fixed schema.
  You see and correct every field before any result is shown. You can also type the
  medicine instead.
- **Exact match or nothing.** Matching is deterministic code in `lib/match`. Every salt,
  salt form, strength (after "eq. to" and unit normalisation), release type and dosage form
  must be identical. Otherwise the answer is "No safe match" or "Cannot verify", with a slip to
  show your pharmacist. There is never a "closest match".
- **No advice.** No dosing, no diagnosis, no advice to switch.
- **Honest numbers.** Every figure in the app, the docs and the media comes from measured
  evals or a cited source. Anything unmeasured is shown as pending.
- **Open source**, with an MCP server (`mcp/`) of 4 read-only tools over the same matcher.

## Status and limits

- **Demo strips are synthetic.** The 12 demo strips are illustrative images with a fictional
  maker. They run the whole flow without any API calls.
- **Real-photo accuracy is not measured yet.** It is pending in the table below until real
  strip photos have been tested.
- **No live app** until PMBI grants data permission.
- **Pending reviews:** a pharmacist review of the matching vocabularies, and a native-speaker
  review of the translations into the other Indian languages (9 languages in all).
- Catalogue rows whose composition cannot be parsed are never matched ("cannot verify").
- Kendra distances are straight-line, not road distances. Some Kendra map positions in the
  source list look wrong; those Kendras are listed without a distance.
- Stock is not guaranteed. Optional "they had it / they did not" reports come from users and
  are labelled as not verified. An official stock feed is built in but stays off unless PMBI
  agrees to provide data.
- Prices are the published Jan Aushadhi prices at the fetch date, not shop prices.
- Upload limit: 3 MB per photo.

## Run locally

```bash
npm ci
git config core.hooksPath .githooks        # pre-commit guard (data, photos, local files)
python -m venv .venv && .venv/bin/pip install -r requirements.lock -e .
npm run data:fetch && npm run data:validate   # official Jan Aushadhi lists, rate limited
npm run data:fetch-pins                       # India Post PIN directory
npm run data:build
npm run demo:render                           # demo strip images (gitignored)
npm run build && npm run demo:local           # http://127.0.0.1:3000, demo strips need no API key
```

`npm run demo:local` serves the build on the loopback address only. In that mode, problem and
stock reports are kept in memory. Copy `.env.example` to `.env.local` to enable photo reading.

```bash
npm run check                                 # lint, types, unit tests, Python checks
npm run test:data                             # data-backed tests on your local snapshot
npm run test:e2e                              # end-to-end tests against next start
npm run evals
```

Deploy notes: [docs/deploy.md](docs/deploy.md) (deploys are gated on data permission).
Operations: [docs/runbook.md](docs/runbook.md). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md).
Security: [SECURITY.md](SECURITY.md).

## Architecture

![Architecture: phone, scan API, extraction model, static data, optional services](docs/architecture.svg)

Details: [docs/architecture.md](docs/architecture.md).

- **Browser (PWA):** confirm screen, matcher in a Web Worker, Kendra lookup from sharded static
  files, My list, and the slip.
- **Server:** `/api/scan` holds the API key, a daily budget cap and rate limits. It is the only
  place a photo goes, and the photo is not stored. There are also small endpoints for problem
  reports, stock reports, client error beacons and health.
- **Data pipeline (Python, `data/`):** fetches, validates, snapshots and diffs the official
  lists and the India Post PIN directory. It includes a price-drift gate.
- **Media (`media/`):** films and graphics generated from the real app and measured facts.

## Evals (measured numbers only)

Generated from `evals/results.json`. Pending means not yet measured, never estimated. These are
results on structured inputs and synthetic checks, not on real photos.

<!-- numbers:start (generated by scripts/check-readme-numbers.ts --write; do not edit) -->
| Metric | Value | n | 95% CI | Status |
| --- | --- | --- | --- | --- |
| `catalogue_parse_coverage` | 0.7844705882352941 | 2125 |  | measured |
| `cost_per_scan_usd` | pending |  |  | pending |
| `extraction_field_accuracy` | pending |  |  | pending |
| `matcher_false_matches_negative` | 0 | 237667 |  | measured |
| `matcher_false_matches_positive` | 0 | 6644 |  | measured |
| `matcher_latency_p50_ms` | 0.271 | 10000 |  | measured |
| `matcher_latency_p95_ms` | 0.42 | 10000 |  | measured |
| `matcher_returned_rows_identical` | structural invariant (tested, not sampled) |  |  | structural_invariant |
| `matcher_strip_self_match_rate` | 1 | 6644 |  | measured |
| `model_comparison` | pending |  |  | pending |
| `photo_abstention_rate` | pending |  |  | pending |
| `real_photo_safe_match_precision` | pending |  |  | pending |
| `scan_latency_p95` | pending |  |  | pending |
| `synthetic_negative_false_matches` | 0 | 8871 | [0, 0.000416] | measured |
| `synthetic_positive_recall` | 1 | 4987 | [0.99923, 1] | measured |
| `synthetic_safe_match_precision` | 1 | 5622 | [0.999344, 1] | measured |
| `unit_tests_python` | 312 | 312 |  | measured |
| `unit_tests_typescript` | 1334 | 1334 |  | measured |
| `user_correction_rate` | pending |  |  | pending |
<!-- numbers:end -->

Lighthouse scores are local lab runs, not field data, so they are not quoted here.

## Privacy

- Photos are re-encoded as JPEG in the browser (EXIF and GPS removed), sent once to Anthropic
  for reading, and not stored or logged by DawaSaathi. The consent screen says so.
- Your location stays in your browser. PIN lookups run on local data.
- There are no accounts, no analytics and no tracking cookies. Rate limiting uses salted
  hashes, never a raw IP.

More: [docs/privacy.md](docs/privacy.md).

## Data and licence

**No data is included in this repository.** The product list, prices and Kendra locations
come from the official Jan Aushadhi portal (janaushadhi.gov.in), published by the
Pharmaceuticals and Medical Devices Bureau of India (PMBI). The portal allows reproduction
only with permission. Build the data yourself with the scripts above, for your own use.
Republishing it, or deploying an app that serves it, needs PMBI's permission.

PIN locations come from the India Post "All India Pincode Directory" (Government Open Data
License - India), with tehsil names from GeoNames (`CC BY 4.0`). Details and attribution are in
[docs/data-licence.md](docs/data-licence.md).

Code: MIT ([LICENSE](LICENSE)). Data is excluded from the code licence.
