# Contributing

Thank you for helping. DawaSaathi gives people medicine information, so the safety rules
below are not negotiable; a pull request that breaks one will not be merged.

## Safety rules (never break)

- The LLM only extracts text into the schema. All matching, pricing and safety decisions
  are deterministic code in `lib/match`.
- The user confirms the extracted composition before any match is shown.
- A match requires every salt, salt form, strength (after "eq. to" and unit
  normalisation), release type and dosage form to be identical. Otherwise NO_SAFE_MATCH.
- Never "closest match". Never dosing, diagnosis or advice to switch. Every result shows:
  "Confirm with your doctor or pharmacist before switching."
- Do not store or log images. Traces are redacted. No accounts, no PII analytics.
- Savings are per unit. Missing or zero MRP: show the generic price only, no percentage.
- Vocabulary changes in `lib/match/vocab` keep `reviewStatus: "PENDING PHARMACIST REVIEW"`
  until a named pharmacist has reviewed them.

## Engineering rules

- Data comes only from official Jan Aushadhi lists; every snapshot records source URL and
  fetch time (UTC stored, IST displayed). Respect the portal's terms; do not commit data.
- No secrets in the repository. Never commit `.env` files.
- Files stay under 500 lines; functions around 50 lines. Every module starts with a short
  summary docstring; public functions have type hints and docstrings.
- Domain-specific error classes only; no bare `except` or catch-all `Exception`.
- No magic numbers or strings; use named constants.
- Business logic is pure; I/O lives in thin adapters.
- Structured logging (pino in TypeScript, `logging` in Python); no `print` for
  operational output.
- Seeded randomness (`SEED = 42`) wherever randomness is used.
- Every measured number lives in `evals/results.json`; a metric that is not measured is
  `pending` with value null. Never estimate.
- Translations in non-English locales keep `reviewStatus: "PENDING NATIVE REVIEW"` until a
  native speaker reviews them.

## Setup

```bash
git config core.hooksPath .githooks   # blocks committing data, real photos and local files
```

## Before opening a pull request

```bash
npm run check        # lint, types, unit tests, file sizes, Python lint/types/tests
npm run test:e2e     # Playwright, mobile and desktop
npx tsx scripts/check-readme-numbers.ts
```

Write commit messages in the imperative mood ("Add PIN prefix fallback"). Do not weaken,
skip or delete a test to make it pass; fix the code.

## Design rules

Warm, trustworthy, high contrast; large tap targets; works on a low-cost Android phone.
Noto Sans family for Indic scripts. No government logos. Footer: "Independent project, not
affiliated with PMBI or the Government of India."
