# Phase 0 feasibility report

Checked 2026-10-04 (all times UTC). Probing used small page sizes and the same anonymous
guest-token flow the public website uses in every visitor's browser.

## 1. Product list: FETCHABLE

| Item | Finding |
| --- | --- |
| Endpoint | `POST https://janaushadhi.gov.in:8443/api/v1/website/getAllProductForWeb` |
| Auth | Anonymous guest token from `GET /auth/generateGuestToken` (JWT, short-lived) |
| Payload | `{"pageIndex":0,"pageSize":3000,"searchText":"","columnName":"id","orderBy":"asc"}` |
| Fields | `productId`, `drugCode`, `genericName`, `groupName`, `unitSize`, `mrp`, `status` |
| Rows | 2,439 (2,125 medicines + 314 "Surgical & Medical Consumables"), all `status = 1` |
| Keys | `drugCode` unique across all rows |
| Prices | 344 rows have `mrp = 0` (price not published) |

### Name-format distribution (2,125 medicines)

| Format | Count | Example |
| --- | --- | --- |
| Single salt with strength | 1,386 | `Risperidone Tablets IP 4mg` |
| Comma / "and" list | 669 | `Olmesartan Medoxomil 20mg, Cilnidipine 10mg and Chlorthalidone 6.25mg Tablets` |
| "A + B (x/y Mg)" | 41 | `Clonazepam + Propranolol Tablet (0.5/20 Mg)` |
| No numeric strength | 29 | (must be NOT_PARSEABLE, never matched) |

### Matcher-relevant findings

- **Salt form is often omitted.** `Metoprolol Extended release Tablets IP 50mg` and
  `Metoprolol Succinate Extended Release Tablets IP 12.5mg` both exist; `Diclofenac 50mg`
  appears next to `Diclofenac Sodium` and `Diclofenac Potassium` products.
  Policy needed: an unspecified catalogue salt form cannot be proven identical to a
  specified strip salt form, so it returns NO_SAFE_MATCH unless a pharmacist-reviewed
  allowlist says the salt form is irrelevant for that molecule.
- **Typos in source data:** `Dithylamine`, `Linceed`, `Chlorthalidon`, `Extended-relase`.
  Needs a reviewed typo/synonym table, not fuzzy matching.
- **Missing units:** `Metoprolol ER 50 Tablets`. Missing unit -> NOT_PARSEABLE.
- **Release type is expressed many ways:** SR, ER, XR, CR, Prolonged, Sustained,
  Extended, Modified, Controlled, "(IR)". 178 medicines carry a release qualifier.
- **"as" phrases are excipients, not salts:** `(Sodium bicarbonate as buffer)`,
  `Benzalkonium Chloride (As Preservative)`. "eq. to" did not appear in the catalogue;
  it appears on strips, so it is an extraction-side normalisation.
- **Pack size** is free text (`10's`, `15 ml Bottle`, `120 MDI`, `Vial & Wfi`). Per-unit
  pricing is computable only for countable units; others show pack price only.

## 2. Kendra list: FETCHABLE (per state)

| Item | Finding |
| --- | --- |
| Endpoint | `POST https://janaushadhi.gov.in:8443/api/v1/website/getAllKendraByStateDistrict` |
| Payload | `{"pageIndex":0,"pageSize":0,"stateId":"7","districtId":"","pinCode":0,"storeCode":""}` |
| "All states" payload | Fails with server error; must iterate per state |
| Sample (Delhi, stateId 7) | 736 Kendras, 736/736 with in-India coordinates |
| Fields | `storeCode`, `kendraAddress`, `pinCode`, `stateName`, `districtName`, `latitude`, `longitude`, `status`, `updatedDate`, plus `contactPerson`, `contactNumber` |

- **Coordinates are supplied**, so pincode geocoding becomes a fallback only for rows
  with missing or out-of-bounds coordinates. Validate per state in Phase 1.
- **PII:** `contactPerson` and `contactNumber` are operators' names and mobile numbers.
  They are dropped at ingestion and never stored, shown, or committed.

## 3. Terms of use: PERMISSION REQUIRED TO REPRODUCE

The portal's copyright policy: *"Material featured on this Portal may be reproduced free of
charge after taking proper permission by sending a mail to us. However, the material has to
be reproduced accurately and not to be used in a derogatory manner or in a misleading
context. Wherever the material is being published or issued to others, the source must be
prominently acknowledged."*

data.gov.in publishes only aggregate Kendra counts, not item-level product or Kendra lists,
so there is no openly licensed alternative.

Consequence until permission is granted:
- Raw and processed snapshots stay **out of git** (`data/snapshots/` is gitignored).
- No public deploy and no npm publish of catalogue data.
- Development and evals proceed locally.

Action for the owner: email PMBI requesting permission to reproduce the product list and
Kendra locations in an open-source, non-commercial lookup tool, with attribution.

## 4. Extraction on real photos: NOT YET RUN

Blocked on two inputs: 20 real strip/box photos, and `ANTHROPIC_API_KEY`.
Go criterion: salts and strengths fully correct on at least 15 of 20 photos.

## Decision

| Gate | Status |
| --- | --- |
| Data fetchable | GO |
| Data reusable publicly | CONDITIONAL: permission email required before any public release |
| Extraction feasible | PENDING inputs |
