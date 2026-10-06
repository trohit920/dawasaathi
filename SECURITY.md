# Security policy

## Reporting a vulnerability

Please report security issues privately through the repository's GitHub security advisory
form ("Report a vulnerability"), not in public issues. Include steps to reproduce. You will
get an acknowledgement within a week. There is no bug bounty.

Medicine-safety issues (a wrong match, a missing safety line, misleading wording) are
treated as security issues: report them the same way.

## What the app does to stay safe

- **Headers on every route:** a per-request nonce Content Security Policy
  (`default-src 'self'`, `script-src 'self' 'nonce-...' 'strict-dynamic'`,
  `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`),
  HSTS with preload, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(self), geolocation=(self), microphone=()`,
  `Cross-Origin-Opener-Policy: same-origin`, `X-Frame-Options: DENY`.
  `e2e/headers.spec.ts` asserts every header on every route; `e2e/csp.spec.ts` asserts zero
  CSP violations on every screen.
- **`style-src 'unsafe-inline'`** is allowed because Next.js and `next/image` emit inline
  style attributes. Scripts never run inline without the nonce.
- **zod runs jitless** (`lib/match/zod-config.ts`) so no `eval` is needed.
- **Upload endpoint:** rate limited before the body is read (rejected uploads count),
  Content-Length checked up front, body streamed with a hard byte cap, image type checked
  by magic bytes, daily spend budget reserved before the model call. Images are never
  stored or logged.
- **Client IP:** only from a trusted source (Vercel's `x-vercel-forwarded-for`, or a
  proxy header you name in `TRUSTED_IP_HEADER`); otherwise all requests share one bucket.
  The rate-limit key is a salted SHA-256 that rotates daily.
- **Secrets:** none in the repository. `.env*` files are ignored except `.env.example`.

## Known dependency advisories

`npm audit --omit=dev` (checked 2026-10-05) reports:

| Package | Severity | Advisories | Assessment |
| --- | --- | --- | --- |
| `postcss` (bundled by `next` 15.5.27) | high | GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849 | Build-time only: PostCSS processes the project's own stylesheets, never user-supplied CSS, and source maps are not loaded from untrusted input. Not reachable at runtime. |
| `next` | moderate | via `postcss` | Same as above. |

The full audit (`npm audit`, including dev tools) adds four high findings in one chain,
`@next/eslint-plugin-next` -> `fast-glob` -> `micromatch` -> `braces` (denial of service on
crafted glob patterns). It runs only in local and CI linting over this repository's own
files and never ships. `eslint-config-next`, which pulled the same chain a second time,
was removed.

The only fix offered is Next.js 16 (a major upgrade outside the pinned stack). Revisit when
upgrading; do not run `npm audit fix --force`.

## Supported versions

Only the latest commit on the default branch.
