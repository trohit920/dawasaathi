# Changelog

All notable changes are listed here. The format follows Keep a Changelog; versions follow
semantic versioning.

## [Unreleased]

### Added
- Photo scan with consent gate, EXIF removal and compression; confirm screen where every
  field can be edited before matching.
- Deterministic closed-world matcher (`lib/match`): exact equality on salts, salt forms,
  strengths, release type and dosage form, otherwise NO_SAFE_MATCH.
- Result screen with per-unit price and saving, Kendra finder by location or PIN code,
  pharmacist slip with print, WhatsApp share and read-aloud.
- Synthetic demo gallery that runs the full flow with no API calls.
- Interface in English and Indian languages (translations pending native review).
- Evals harness (`evals/`) writing `evals/results.json`; evals page in the app.
- MCP server (`mcp/`) with read-only tools over the same matcher.
- Security headers and a per-request nonce Content Security Policy on every route.

### Changed
- On a missing or unsafe match the pharmacist slip is the primary action.
- Kendras whose map position looks wrong are listed as "location unverified" without a
  distance instead of being ranked.
- Slips made from demo strips are marked as illustrative on screen, in print and in shared
  text.

- Medicines named only in catalogue rows that cannot be parsed now give "cannot verify"
  instead of "not in the list".
- MCP `search_generic` lists single-ingredient products before combinations.

### Security
- Upload size is enforced while streaming; rate limiting runs before body parsing; the
  client IP comes only from a trusted platform header.
