# Deploy (Vercel)

Do not deploy publicly until PMBI has granted permission to reproduce the data
(see `docs/permission-email.md`). These steps are ready for when it has.

## 1. Build the data

The data is not in the repository. Build it on the machine that deploys:

```bash
npm run data:fetch && npm run data:validate && npm run data:build && npm run demo:render
```

This writes `public/data/` (catalogue, Kendra index, PIN centroids, unverified list) and
`public/demo/`. Deploy with the Vercel CLI from this machine (`vercel deploy --prebuilt`
after `vercel build`) so the generated files are included; a Git-triggered build would not
have them.

## 2. Project settings

- Framework: Next.js. Node 22.
- Region: `bom1` (Mumbai), set in `vercel.json`.
- `/api/scan` has `maxDuration` 30 seconds (`vercel.json` and the route).

## 3. Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | For photo reading | Without it, scan reports "not available" and offers demo strips |
| `EXTRACTION_MODEL` | No | Default `claude-haiku-4-5-20251001`. Must have prices in `lib/extract/prices.json`; an unpriced model disables photo reading so the budget cap cannot be under-counted |
| `DAILY_BUDGET_USD` | No | Default `1.00`; above it, scan falls back to the demo gallery |
| `RATE_LIMIT_SALT` | Yes in production | Long random string; rotate if leaked |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Required in production for photo reading | Shared rate limit and budget across instances. When `NODE_ENV` is `production` and Upstash is missing, photo reading is disabled (fails closed) and the scan screen offers the demo gallery |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` | No | Redacted tracing |
| `TRUSTED_IP_HEADER` | Self-hosting only | Ignored on Vercel. If unset when self-hosting, every client shares one rate-limit bucket, so one person can use up scanning for everyone; set it to the header your proxy writes |

Vercel sets `VERCEL=1`; the app then reads the client IP from `x-vercel-forwarded-for`
(falling back to `x-real-ip`, then `x-forwarded-for`), which Vercel sets and overwrites to
prevent spoofing (Vercel docs, "Request headers").

## 4. Upstash

Create a Redis database in a Mumbai-adjacent region, copy the REST URL and token into the
Vercel environment. Without Upstash, development uses in-memory counters (per instance,
reset on cold start). In production the app refuses to read photos without Upstash: the
daily budget must be shared across serverless instances, so it fails closed.

## 5. Langfuse

Create a project, copy the public and secret keys and the base URL. Tracing starts only when
both keys are set. Images never reach Langfuse; check a trace after deploying to confirm.

## 6. After deploying

```bash
curl -sI https://<your-domain>/en | grep -iE 'content-security|strict-transport|x-frame'
```

The e2e suite (`e2e/headers.spec.ts`, `e2e/csp.spec.ts`) runs against a local
`next start`; `playwright.config.ts` has no external base URL, so check a deployment with
the curl command above. Then update the README live link.

## Local demo mode (`LOCAL_DEMO=1`): never for deploys
`next start` runs in production mode. Without Upstash, problem reports, stock reports and photo
reading fail closed (503). To try these features on your own machine:

```bash
npm run demo:local                # next start -H 127.0.0.1 -p 3000 with LOCAL_DEMO=1 and LOCAL_DEMO_BIND=127.0.0.1
```

Only this script is supported. It makes the server listen on the loopback address alone, and it
sets `LOCAL_DEMO_BIND=127.0.0.1`, which the app requires. `LOCAL_DEMO=1` without the loopback bind
is unsupported and is refused: any client can forge the Host header, so on a public server Host
alone must never unlock the memory adapters.

- **When it works.** All of these must hold:
  - `LOCAL_DEMO` is exactly `1`, and `LOCAL_DEMO_BIND` is `127.0.0.1` (set only by `npm run demo:local`);
  - neither `VERCEL` nor `CI` is set;
  - the request's Host is `localhost`, `127.0.0.1` or `[::1]` (an extra layer, not the main guard).
  Requests from another device on your network still get 503.
- **What it does:**
  - Reports, stock reports and the photo-reading budget use in-memory stores. Everything is lost on restart.
  - The footer says "Local demo mode: reports are kept in memory only."
- **On Vercel or CI** the flag is ignored, and an error is logged at startup (`local_demo.refused`).
- **Deploys:** `npm run check:deploy` fails with `LOCAL_DEMO_SET` while the variable is set. Never set it in Vercel.
