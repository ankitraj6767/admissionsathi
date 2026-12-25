# Verified catalogue workflow

## Important: this is not a database migration

The existing catalogue seed is a development fixture, not a source of truth. Never run `npm run db:seed` or `npm run db:seed:fresh` on a live database: they overwrite content and delete operational records. Do not rename a fictional college to a real institution while retaining fabricated fees, review counts, placements or links.

### Ranking preview

`data/verified/nirf-2025-engineering-sample.json` contains six historical, source-linked NIRF engineering ranking rows. The file establishes the institution's displayed name and location and that particular 2025 ranking; it does not establish current fees, recognition, admissions, ratings or placements.

```bash
npx tsx scripts/validate-verified-catalog.ts data/verified/nirf-2025-engineering-sample.json
```

The validator checks structure, duplicates, year/URL consistency and approved NIRF URLs, and produces draft rows. It never writes to MongoDB and cannot independently verify that submitted figures are correct. Reconcile every draft against the official table and an existing institute identity; create or update the ranking manually only after review. Do not mark a whole institute as verified from a ranking alone.

### Reliable public sources

- [NIRF 2025 Engineering](https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html) and [Overall](https://www.nirfindia.org/Rankings/2025/OverallRanking.html): historical rank, score, category and edition. Use the current edition only when an official publication exists.
- [UGC university directory](https://www.ugc.gov.in/universitydetails): university legal identity and listing status. Do not infer that every programme is approved.
- [AISHE institution directory](https://dashboard.aishe.gov.in/hedirectory/): identity and institutional metadata. Verify survey year and source coverage.
- [National Medical Commission college/course search](https://nmc.org.in/information-desk-college-and-course-search): medical programme and seat/recognition information for the relevant academic year.
- [JoSAA opening and closing ranks](https://josaa.nic.in/or-cr/): historical opening and closing ranks, by institute/branch/round/category/quota. Import exact values only; use existing predictor CSV preview and versioned publish/rollback. Never present historical ranks as guaranteed future admissions.
- For tuition, admission deadlines, scholarships, placement statistics and hostel availability, use the named institution's official admissions and disclosure documents for the specific cycle, not a marketing summary or generated estimate.

A production update should first export a backup and dry-run exact identity matches, preserve all leads, user accounts and independently curated records, create draft revisions with field-level source/date evidence, and publish only verified fields. Missing values stay missing. A college profile should distinguish source-backed information, historical data, and information awaiting verification.

## Initial official institution cohort

The 24 institution identities in `data/verified/nirf-2025-cohort.json` are from the official [NIRF 2025 category tables](https://www.nirfindia.org/Rankings/2025/Ranking.html), with institution webpages and ownership evidence stored per record. These are historical **category** rankings, not overall ranks, guarantees, or a current admission offer. Missing fees, hostel availability, course seats, placements, ratings and eligibility are intentionally unpopulated.

The additive importer is idempotent by identity, never overwrites a matching college and never deletes existing data. Use a temporary connection environment variable, never a committed secret. Preview:

```sh
node scripts/import-verified-colleges.mjs --database=admissionssathi
```

After reconciling the preview and reviewing the evidence, pass its exact digest and a new backup directory outside the checkout. A changed catalogue identity snapshot or source manifest aborts before writes. The preview and apply both use a transaction snapshot; the importer never retries a changed snapshot automatically. It writes and verifies BSON/EJSON backups of the affected catalog collections and inserts new records atomically using a MongoDB transaction. Existing identities are skipped, not overwritten. A post-commit read verifies all inserted IDs.

```sh
node scripts/import-verified-colleges.mjs --database=admissionssathi --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir=/path/outside/repo/new-backup-directory
```

An institution profile remains unverified in the full-profile admin flag until the remaining claims have been individually reviewed. View its NIRF evidence under Rankings and the official website for current admissions. Do not substitute a category rank for an overall rank.

For a structurally validated batch without a database, use `node scripts/import-verified-colleges.mjs --file=data/verified/nirf-2025-cohort-3.json --validate-only`. Always review the named source documents independently; structural checks are not a substitute for factual verification.
