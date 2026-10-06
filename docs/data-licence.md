# Data licence

## Source

- Products and prices: `https://janaushadhi.gov.in:8443/api/v1/website/getAllProductForWeb`
- Kendras: `https://janaushadhi.gov.in:8443/api/v1/website/getAllKendraByStateDistrict`

Published by the Pharmaceuticals and Medical Devices Bureau of India (PMBI) on the Jan
Aushadhi portal. Every snapshot records the source URL, fetch time (UTC), row count and
SHA-256.

## Terms

The portal's copyright policy says material "may be reproduced free of charge after taking
proper permission by sending a mail to us. However, the material has to be reproduced
accurately and not to be used in a derogatory manner or in a misleading context. Wherever
the material is being published or issued to others, the source must be prominently
acknowledged."

## What this repository does until permission is granted

- Snapshots (`data/snapshots/`) and generated data (`public/data/`) are gitignored.
- The app is not deployed and the MCP package ships no data.
- The fetcher identifies itself with a descriptive User-Agent and waits between requests.
- The data can be rebuilt locally from the official source with
  `npm run data:fetch && npm run data:build`, for personal use only. Republishing the
  rebuilt data, or deploying an app that serves it, needs PMBI's permission.

## Attribution in the app

The result and About screens credit the Jan Aushadhi portal; results show the fetch
date in IST. The footer states that DawaSaathi is independent and not affiliated with
PMBI or the Government of India.

## PIN code directory (PIN to location and area names)

PIN codes are turned into a map point and an area name ("175037: Cholthra, Sarkaghat,
Mandi") from two open datasets. Kendra positions are no longer used to guess where a PIN
is, except as a flagged fallback.

| | India Post directory (chosen, primary) | GeoNames IN postal codes (secondary) |
| --- | --- | --- |
| Dataset | "All India Pincode Directory till last month", Department of Posts, on data.gov.in (resource 5c2f62fe-5afa-4119-a499-fec9d604d5bd) | `https://download.geonames.org/export/zip/IN.zip` |
| Licence | Government Open Data License - India (GODL-India). Free use, adaptation and redistribution with attribution | CC BY 4.0, per the GeoNames readme (it links the 3.0 deed) |
| Coverage, checked 2026-10-05 | 165,627 post offices, 19,586 PINs; 153,612 offices with in-box coordinates after repairing 791 swapped pairs | 155,570 rows, 19,238 PINs |
| Coordinate quality | Per-office points, mostly good for head and sub offices. Branch offices often copy one default point (30,082 offices share a point with 3 or more others) | Each row is graded 1 (estimated) to 4. 175037 is grade 1, 21 km from Sarkaghat town, in the wrong tehsil. Grade 3 and 4 rows repeat district defaults (for example, all of 413102 Baramati at one point 50 km away) |
| Tehsil | Not in this release | Present (admin3), used for the area label |

**Choice.** India Post is the authority for PIN coordinates, district and state, and it is
the publisher of PIN codes. GeoNames is used only for the tehsil and as a flag-only
cross-check. Its points are too often estimated or copied from a default to rank Kendras.
For example, its 175037 point would still have put Bhangrotu first.

**How the file is obtained.** data.gov.in and api.data.gov.in were unreachable from the
build machine (HTTP 503 and connection refused, 2026-10-05), and the resource has no
public API. The pipeline therefore downloads a byte-pinned copy:
`devzoy/indian-pincode@26b2265/data/raw-data.csv.gz`. The decompressed CSV must hash to
`53a708b5...9603385`, the SHA-256 that copy records for its data.gov.in API export of
2025-10-03. An independent copy (`aniket-thapa/india-pincode-api`, `data.csv`) has the same
165,626 unique rows. A refreshed official CSV can be used directly:
`npm run data:fetch-pins -- --india-post-file <download.csv>`.

**Validation (data/dawasaathi_data/pin_directory.py), with counts from the 2026-10-05 build:**

| Rule | Effect |
| --- | --- |
| Point outside the India box (lat 6 to 37.6, lng 68 to 97.5) | Dropped, unless swapping the pair puts it in the box (1,820 dropped, 791 repaired) |
| Office farther from its own district's median than max(50 km, 3 x the district's median radius) | Excluded (9,119) |
| A point shared exactly by 3 or more branch offices (a copied default) | Excluded (30,082) |
| Branch farther than 40 km from its sibling branches | Excluded (7,196) |
| PIN point | Median of the head and sub offices. If 3 or more consistent branches disagree by more than 40 km, the branch median is used instead (835 PINs, flagged) |
| No trusted point left | The PIN keeps its names but gets no point, and lookup falls back (537 PINs) |
| Same-named GeoNames place (grade 4, not a shared default) more than 25 km away | Flagged in the report only |
| PIN state differs from the majority of its 3-digit prefix | Flagged in the report only (137) |

Result: 19,049 PINs have a trusted point. A sweep over 8,421 PINs that have Kendras with
that exact PIN found that the nearest Kendra shares the PIN for 65.1% of them, and an
own-PIN Kendra is in the top 5 for 78.8%. The exceptions are written, not hidden, by
`npm run test:data` to `test-results/pin-sweep-exceptions.json`. Most are dense towns where a
neighbouring PIN's Kendra is nearer, or Kendras whose recorded PIN or position looks
wrong. 248 of them have their own-PIN Kendra more than 50 km away.

**Attribution (shown in the app from `/data/pins/meta.json`):**

> Department of Posts, Ministry of Communications, Government of India: All India Pincode
> Directory till last month, Open Government Data (OGD) Platform India,
> https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month. Published
> under the Government Open Data License - India, https://www.data.gov.in/Godl
>
> Postal code data from GeoNames (https://www.geonames.org), licensed under CC BY 4.0

**Known district-wide errors, and the cross-check against Kendras.** Some India Post
coordinates are wrong for a whole district. In UP Pratapgarh, 304 of 363 offices sit near
21.5 N, which is in Chhattisgarh. All of Firozabad sits near 24.2 N, about 320 km south of
the town. No check inside the directory can see this, so the build compares each
district's median directory point with the median of the same district's PMBI Kendras.
A district more than 50 km off is distrusted as a whole: 11 districts in the 2026-10-05
build, listed with their distances in `public/data/kendras/build-report.json`. Any single
point more than max(60 km, 3x the district's median distance) from its district's Kendras
is also distrusted. Distrusted PINs keep their names. Their point falls back to the
exact-PIN Kendra centroid, else to a flagged prefix, and is never shown as precise (333
PINs in this build).

**Residual single-point errors (measured 2026-10-05).** After the district, placeholder and
own-Kendra cross-checks, an independent tester sample of 70 PIN-precision points found 6
more than 15 km from their true location (8.6%, Wilson 95% CI 4.0-17.5%), for example
416709, 581365 and 756171. These PINs have no Kendra of their own to cross-check against.
The app therefore labels every PIN-based distance "from the PIN area centre", shows the
area name so a user can spot a wrong area, and offers "Use my location for exact
distances". Owner action: report these coordinates to the Department of Posts (list in
.dev/reports/tester-final-A.md).

**District-HQ placeholders (fix-11).** 1,998 PINs share their directory point with at
least 2 other PINs (275 points). These are district headquarters coordinates, for example
one Nagapattinam point carried Kodiakkarai, about 50 km away. These points are withheld
before any other check. 172 points are shared by exactly 2 PINs: they are kept and
counted in the build report.

**Owner action:** report these district-wide errors to the publisher (Department of Posts,
through the "contact" link on the data.gov.in resource page), attaching the
`directoryCrossCheck` list from the build report.

PIN snapshots live in `data/snapshots/pins/` and, like all generated data, are gitignored.

## Code licence

The code is MIT licensed. The data is excluded from that licence.
