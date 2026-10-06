# Price-drift acknowledgements

`npm run data:drift-gate` flags products whose MRP changed by more than 50% or whose unit
size text changed between the two newest snapshots. A deploy is refused until each flagged
drug code is acknowledged here, in `data/acks/<new snapshot id>.json`:

```json
{ "reviewedBy": "name of the reviewer", "reviewedAtUtc": "2026-10-05T10:00:00Z", "drugCodes": [1005, 1021], "note": "Checked against the Jan Aushadhi product page" }
```

Check each row against the official product list before acknowledging it. A data-entry error
(for example a 10x price) is reported to PMBI and the snapshot is not deployed.
