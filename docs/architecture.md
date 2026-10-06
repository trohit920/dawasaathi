# Architecture

![Architecture diagram](architecture.svg)

## Flow

1. **Scan (S3).** The browser strips EXIF/GPS and compresses the photo, then posts it to
   `/api/scan` with the consent header. Demo strips skip this step entirely.
2. **Extraction (`lib/extract`, `lib/scan`).** The route rate-limits first (before the body
   is read), checks Content-Length, streams the body with a hard byte cap, sniffs the image
   type from magic bytes, reserves the daily budget, and asks the extraction model to fill
   a strict schema (`lib/match/extraction-schema.ts`). The model never sees the catalogue
   and never decides anything.
3. **Confirm (S4).** Every component (molecule, salt form, strength, release) and the
   dosage form is shown and editable. Nothing is matched until the user confirms.
4. **Match (`lib/match`, in a Web Worker).** Pure, closed-world, exact equality after
   reviewed normalisation (units, "eq. to" basis rules, release-term lexicon). Outcomes:
   `MATCH`, `NO_SAFE_MATCH` (with the differing attribute), `CANNOT_VERIFY` (the list
   names every molecule only in rows that cannot be parsed; no product is shown) or
   `NOT_IN_CATALOGUE` (no row, parsed or unparsed, names the molecules).
5. **Result (S5).** Per-unit price and saving, prices for 30 units, fetch date in IST, and
   the safety line on every result. Without an exact match the slip is the primary action.
6. **Kendras (S6, `lib/kendra`).** Nearest Kendras by browser geolocation or PIN code,
   computed on device from a static index. Kendras far from their PIN area are excluded
   from ranking and listed as "location unverified" with no distance.
7. **Slip (S7).** Request text in the user's language and English, generic names, drug
   codes and the composition; print, WhatsApp share and read aloud.

## Modules

| Path | Responsibility |
| --- | --- |
| `lib/match` | Parser, normaliser and matcher (pure) |
| `lib/extract` | Model client, prompt, cost table |
| `lib/scan` | Request handling for `/api/scan` (pure handler plus adapters) |
| `lib/guard` | Image checks, rate limit, budget, client key |
| `lib/kendra` | Kendra index build, nearest search, display helpers |
| `lib/i18n` | Locales and typed message keys |
| `lib/security` | CSP builder and static security headers |
| `lib/observe` | Logger and redacted traces |
| `data/` | Python fetcher and validator for official lists |
| `evals/` | Python evals harness writing `evals/results.json` |
| `mcp/` | MCP server exposing read-only tools over `lib/match` |

## Rendering and caching

Pages are rendered per request so every response gets a fresh CSP nonce
(`middleware.ts`). Static data (`/data/*`), demo images and build assets are served from
the CDN and cached by the service worker for offline use.
