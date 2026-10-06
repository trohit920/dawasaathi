# Privacy

These are design notes against India's Digital Personal Data Protection Act, 2023 (DPDP).
They are not a legal opinion or a compliance claim.

## What is collected

| Data | Where it goes | Kept |
| --- | --- | --- |
| Medicine photo | Browser, then `/api/scan`, then the extraction model (Anthropic, outside India) | Not stored or logged by DawaSaathi |
| Extracted label reading | Back to the browser; optionally to Langfuse traces (fields below) | Browser session; Langfuse retention as configured by the operator |
| Location | Stays in the browser (nearest Kendra computed on device) | Not sent |
| PIN code | Stays in the browser | Not sent |
| Client IP | Used only to derive a rate-limit key | Only SHA-256(IP, secret salt, IST date); raw IP never stored or logged by the app |
| Request metadata | The hosting platform's request logs (for Vercel: request path, client IP, user agent, status, time) | Platform retention; not controlled by the app |

There are no accounts, no analytics, no advertising and no tracking cookies.

## Consent

Before the camera or file input appears, the scan screen states: "DawaSaathi does not
store your photo. It is sent to Anthropic (an AI service outside India) only to read the
label." The request carries a
consent header; without it the server rejects the upload. The demo gallery needs no
consent because no data leaves the device.

## Data flows outside India

- **Anthropic** receives the re-encoded JPEG for text extraction. DawaSaathi makes no
  claim about how long Anthropic keeps it: that is governed by the operator's Anthropic
  account terms. **Owner action:** read Anthropic's current API data-retention terms
  before deploying, and change the consent text if they require more than it says.
- **Langfuse** (optional) receives one trace per scan with exactly these fields
  (`lib/scan/handle-scan.ts`, `lib/observe/langfuse-sink.ts`):
  - name (`scan.extract`), model id, prompt version, status, latency in ms, input and
    output token counts;
  - input: the image replaced by `{redacted: true, bytes, mime}` (no pixels);
  - output: the full extraction as returned by the model: brand name, each component
    (name as printed, molecule, salt form, strength, per-volume basis, "eq. to",
    release), dosage form and release as printed, pack count, pack volume, printed MRP,
    what the MRP applies to, and the list of unreadable fields; on failure only the
    failure reason.
  No IP address, location, PIN code or cost figure is sent.
- **The hosting platform** (Vercel when deployed) keeps its own request logs, including
  the client IP address, request path and user agent, under its retention policy.
- **Upstash** (optional) stores hashed rate-limit keys and the daily spend counter.

## Data minimisation in the source data

The official Kendra list contains operators' names and mobile numbers. These fields are
dropped at ingestion and are never stored, shown or committed.

## Rights requests

Because no personal data is stored against an identity, there is nothing to access or
erase. Hashed rate-limit keys expire within a day or two.
