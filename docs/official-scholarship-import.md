# Official higher-education scholarships, AY 2026–27

The source manifest contains ten distinct real schemes, including existing AICTE Pragati and Saksham (degree/diploma tracks grouped), and eight additional government scholarship schemes. The official NSP AY 2026–27 scheme calendar was retrieved 26 December 2026 IST. It currently lists 31 December as the student deadline for Pragati, Saksham, Swanath, UGC Ishan Uday, UGC National PG, PM-USP CSSS (fresh applications) and Top Class ST/Disability. Top Class SC and PM YASASVI College students' applications closed 11 December. Verification deadlines are not student deadlines. Always consult the live NSP notice for further extensions and renewal-specific dates.

All descriptions are summaries, not funding-match determinations. Official URLs and retrieval date are embedded in details and eligibility HTML (compatible with existing schema), and each record uses official NSP student navigation. Amount notes retain frequency, unit and conditions; no made-up comparable maximum, no synthetic deadline time, no unsupported minimum percentage or course/college links. For SC and ST Top Class, exact current-year figures are deliberately omitted because the current NSP links point to earlier guideline editions and the SC 2026–27 full revised text was not readable. Do not infer eligibility or awards from listing metadata alone. The manifest includes current program/calendar evidence and earlier rule references as clearly labeled in copy.

## Preview and apply

- Set MongoDB connection credentials using the secure environment. No credentials should appear in command arguments, output, or source files.
- Preview: `npx tsx scripts/import-official-scholarships.ts --database <db>`.
- Review the database, expected digest, each inserted or updated slug, all warnings and the manifest evidence. Apply only if approved:
  `npx tsx scripts/import-official-scholarships.ts --database <db> --apply --expect-plan-sha <sha256> --backup <new-absolute-private-file-outside-checkout>`.
- The importer uses no deletion, updates only the two exact previous-cleanup AICTE placeholders (all critical fields blank, exact identity, provider, URL, status and cleaned content), preserves existing IDs/editorial metadata, and inserts genuinely absent verified schemes only. It never overwrites unrelated or edited existing schemes; colliding names/slugs are warned and skipped.
- The verified BSON backup stores full preimages and deterministic insert IDs, and the transaction rechecks the preview digest. If drift, duplicate ID, or lack of transaction support occurs, abort without a nontransactional fallback. After commit a new dry-run should contain zero changes. Retain the private backup; rollback only individual unchanged imported rows after assessing later edits.
- Database dates represent India calendar dates at midnight IST. UI uses inclusive India calendar dates rather than asserting a cutoff time; no deadline means information unverified, not "open".
- For unreviewed subsequent academic years create new authoritative evidence and review dates rather than reusing this year's calendar.
