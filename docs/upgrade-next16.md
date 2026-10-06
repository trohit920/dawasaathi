# Upgrade plan: Next.js 15.5 to 16 (plan only, not started)

Status: plan. Target: before launch day + 30. Source: the official guide
https://nextjs.org/docs/app/guides/upgrading/version-16 (read 2026-10-05, docs version 16.3.8).
Current versions: next and @next/eslint-plugin-next 15.5.27, react and react-dom 19.3.0,
@serwist/next 9.5.13, TypeScript 5.9.3, ESLint 9 flat config, Node at least 22.12.

## Why
`npm audit` (2026-10-05) reports two items. Next 15.5 bundles a postcss with two high-severity
advisories: XSS through an unescaped `</style>` in the stringify output, and a file read
through an attacker-controlled sourceMappingURL. Both apply at build time to CSS we write
ourselves, so the real risk is low, and npm's fix is next@16.3.8. Separately,
`@next/eslint-plugin-next` pulls in a braces/micromatch denial-of-service (high, dev only).
Staying on an old major release also delays later security fixes.

## Decision needed first: browser support floor
**Next 16 supports Chrome 111+, Edge 111+, Firefox 111+ and Safari 16.4+.** DawaSaathi's floor
today is Chrome 85 (package.json browserslist and public/browser-check.js), chosen for
low-cost Android phones that may run an old WebView or Chrome. Before upgrading, the owner
must decide one of the following:
1. Raise the floor to Chrome 111. Update browserslist and the checks in browser-check.js
   (add a Chrome 111 feature such as `Array.prototype.findLast` or CSS `:has()`, so the
   "too old" message keeps telling the truth).
2. Stay on 15.5.x, with security patches only, until real usage data shows how many users are
   below Chrome 111.

Recommendation: measure first. Add the share of `__dawasaathiTooOld` hits for a Chrome 111
check to the anonymous error beacon counts for 2 weeks, then decide.

## Breaking changes that affect this repo
| Change in 16 | Where it hits us | Action |
| --- | --- | --- |
| Turbopack is the default for `next build`; a webpack config makes the build fail | `@serwist/next` injects a webpack plugin (the service worker build) | Either build with `next build --webpack` (the smallest change), or move to Serwist's Turbopack path if the 9.x docs support it then. Verify `public/sw.js` is produced and precaches only icons, demo images and favicon |
| `middleware` is renamed `proxy`; the `proxy` runtime is Node.js only | `middleware.ts` sets the per-request nonce CSP | Rename it to `proxy.ts` with an exported `proxy` function (the codemod does this). Re-run the CSP and headers e2e suites. The matcher (`/api` excluded) must be unchanged |
| Synchronous `params`, `searchParams`, `headers()` and `cookies()` are removed | Every `[locale]` page and layout | Run `npx @next/codemod@canary next-async-request-api .` and check with `next typegen` types |
| `next lint` and the `eslint` key in the config are removed | We already run `eslint .` directly | Bump `@next/eslint-plugin-next` to 16 (flat config is now the default) |
| `experimental.globalNotFound` | `next.config.ts` (multiple root layouts) | Check whether it is stable in 16 and move it if so. The `/xx/nope` e2e must still return the global not-found page |
| `next/image` defaults changed (qualities [75], imageSizes without 16, and others) | We do not use `next/image` | None (grep for it again before the upgrade) |
| Separate dev and build output dirs (`.next/dev`) and a lockfile | `distDir` from NEXT_DIST_DIR | Confirm that per-user dist dirs still work for concurrent builder and designer builds |
| React 19.2 canary channel in the App Router | We pin react 19.3.0 | Keep the versions that Next 16 lists as peers. Run the jsdom component tests |

## Steps (one branch, `upgrade/next16`)
1. Run `npx @next/codemod@canary upgrade latest`, then the async Request API codemod.
2. Set the build script to `next build --webpack` (Serwist) unless Turbopack support is
   confirmed.
3. Rename `middleware.ts` to `proxy.ts` and re-check `/api` exclusion and nonce propagation.
4. Run `npm run check`, `npm run test:data` and `npm run check:trace` (the scan function still
   ships the catalogue, and the health function ships build-report.json).
5. Run the e2e suite on both projects, including CSP, headers, offline (service worker),
   a11y and i18n, plus Lighthouse on mobile.
6. Deploy a preview, then run the `/api/health` smoke check and one real phone check on
   Android Chrome.
7. Rollback plan: the upgrade ships as its own deployment. Use Vercel instant rollback to the
   previous production deployment if anything regresses (docs/runbook.md).

## Gate
The upgrade merges only when every existing e2e, CSP and header test passes unchanged. No
test is relaxed to make the upgrade pass.
