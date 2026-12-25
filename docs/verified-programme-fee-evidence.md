# Source-linked programme fee evidence: review and import

## Data contract and display policy

Add optional `CollegeCourse.feeEvidence: StoredProgrammeFeeSchedule[]` via the accompanying model patch. Each schedule retains exact institution and programme identity, source URL and section, retrieval date, stated academic cycle, campus where applicable, source notes, and all separately labelled fee facts. A fact records the amount, currency, category and basis, including any explicitly stated exemption, refundability, included/excluded services, applicable programme or academic years or provisional status. The schema validates the supported fee basis and official institutional URL allowlist, and rejects arbitrary unrecognized fields. Each schedule has a stable programme/cycle/campus evidence ID and a hash of the evidence payload. The hash supports review, not a cryptographic signature by the university.

For public listings and admin editors:

* Show source link, academic cycle, applicable category and fee basis alongside every amount. Use FEE_BASIS_LABELS, formatFeeEvidenceAmount and feeEvidenceNotice in the shared lib. Show the sourceNotes and inclusion/exclusion/refundability/waiver fields. Show historical and provisional amounts only in separately labelled sections; a future or expired fee cycle is not a statement of today's payable price. A zero tuition waiver never means a zero overall cost.
* Distinguish pure tuition from tuition-and-facilities, bundled programme costs, academic-year aggregates including deposits, refundable deposits, and one-time charges. Do not add overlapping component and total rows together. Do not derive annual or programme-total amounts by multiplication, divide bundled costs into tuition or convert USD into INR without separately documented rates.
* Do not treat a relation's existing annualFee, totalFee or hostelFee as source-linked merely because feeEvidence exists. Those scalar fields may contain manually maintained data. Do not promote category-specific, historical, provisional, tuition-only, first-semester or bundled amounts into generic annual/total fee filters or budget recommendations. A future scalar fee migration must independently establish a current, unconditional universally applicable complete fee, exact corresponding basis/currency, and field-level provenance; it must skip an already populated metric pending admin review. Batch 1 does not qualify any scalar values, so it modifies none of them.
* Admins should see complete schedule evidence, source/date/cohort and source conflict flags, and should review corrections rather than silently overwriting a published schedule. Incorrect or uncertain records require manual review. Any future edit form that changes evidence must validate the exact schema and refresh the payload hash; avoid general Mixed JSON patches. Continue protecting the existing student-budget trust checks.

## Scope and safety

The 26 schedules (104 fee facts) in data/verified/programme-fee-evidence-1.json match 24 staged programme identities. The original programmes-1.json cohort is required to re-check matching source URL, institution, programme name and admissions provenance. No new institution, Course or CollegeCourse records are created. Every relation is matched to an exact published, NIRF-backed identity and its active source-linked CollegeCourse plus approved canonical Course mapping, duration, level, mode and college association. Missing, ambiguous or edited identities block the row. An existing schedule for the same programme/cycle/campus is never overwritten, even if the source differs; exact repeats are idempotent skips. A malformed existing evidence array is also preserved.

Default (no database flag) reads the local JSON evidence and cohort, validates them, and reports the counts and source blockers, without connecting:

    node scripts/import-verified-programme-fees.mjs --validate-only

Optional offline dry run with an operator-provided EJSON snapshot containing `colleges`, `courses`, `collegecourses` arrays (no connection):

    node scripts/import-verified-programme-fees.mjs --snapshot=/private/catalog-snapshot.ejson

For a live read-only preview after connectivity is restored, supply an authorized temporary MONGODB_URI in the process environment, never a credential in a command or repo:

    node scripts/import-verified-programme-fees.mjs --database=YOUR_DB

Review all proposed schedule additions and skipped blockers; no writes occur. Apply only using the exact **live** preview digest and a fresh private backup directory outside checkout:

    node scripts/import-verified-programme-fees.mjs --database=YOUR_DB --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir=/private/new-unique-folder

Apply re-plans in a snapshot transaction, verifies the source/catalog/plan digest, saves and rereads scoped EJSON backups with SHA-256 manifest before modifying only CollegeCourse.feeEvidence, and checks exact prior evidence field/active identity. It writes atomically with majority write concern and verifies exact persisted evidence afterwards. Analytics counters/timestamps do not invalidate the digest; relevant identity, link, provenance, metric or evidence edits do. Offline snapshots cannot be applied. Secure the backup folder on the operator's own machine; do not commit or publicly share backups. In an ambiguous commit, inspect before attempting another apply.

Offline tests (Node 24, no live DB):

    node --test scripts/import-verified-programme-fees.test.mjs

Evidence is staged only; no database connection or production execution was carried out by the implementer.
