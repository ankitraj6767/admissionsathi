# Admission Sathi verified data catch-up: operator runbook

Scope as of 26 December 2026: deployed source-only references are not equivalent to MongoDB rows. The live database was previously verified to have 56 real colleges after the explicit demo cleanup. The new source catalogue contains 184 historical NIRF identities, 82 Government rank-neutral identities, and 19 Private/Deemed identities (285 total static identities); the exact live insertable count will depend on the protected identity snapshot and skipped records. Never promise 285 live profiles before the actual transaction and post-commit audit.

## Preflight before any live imports

- Resume only on the authorized machine/network with MongoDB connectivity and securely provided credentials. Verify the intended database name against the previous successful operation; the repository examples use admissionssathi. Do not infer database identity from a connection string. Keep temporary MONGODB_URI out of console output, git, logs, screenshots, exports and messages.
- Use the latest tested/pushed main commit and install the locked dependencies. Confirm source-only manifests and corresponding import scripts are present, including those in newer releases. Review any new live editor records and current release status. No demo seed, no fresh seed, no destructive cleanup replay, no direct blanket collection updates.
- Choose a private absolute backup parent outside the checkout; unique subdirectory per MJS job, unique new file path per TS job. Backups contain BSON data, so keep restricted to the authorized machine/private storage and protected with suitable filesystem permissions. Do not upload them to GitHub or a shared public drive.
- Every operation below must be independently previewed using a live snapshot. Review identities, exact counts, skipped/ambiguous conflicts, source cycle and scope, and the plan digest. Re-preview after each preceding mutation; never reuse a stale or offline digest. Use one job at a time. Do not auto-loop apply jobs, auto-resolve skipped identities, or reclassify edited/protected records. If the transaction reports post-commit verification failure, stop and inspect the committed state and backup; do not rerun blindly.
- Before live access, use only structural validate-only or pure validator tests. These verify pinned manifest shape, not live counts.

Example PowerShell configuration (only the operator sets these nonsecret paths; the database name must be verified first):

    $db = 'admissionssathi'
    $backups = 'C:\Private\AdmissionSathiBackups\2026-12-26-catchup'

No credential is embedded in this runbook.

## 1. Core catalogue identities (ordered cohorts)

Run the following exact previews first, in the listed order. Previously applied cohorts should yield zero new rows if unchanged; conflicts are retained and reviewed.

    node scripts/import-verified-colleges.mjs --database=$db --file=data/verified/nirf-2025-cohort.json
    node scripts/import-verified-colleges.mjs --database=$db --file=data/verified/nirf-2025-cohort-2.json
    node scripts/import-verified-colleges.mjs --database=$db --file=data/verified/nirf-2025-cohort-3.json
    node scripts/import-verified-colleges.mjs --database=$db --file=data/verified/nirf-2025-cohort-4.json
    node scripts/import-verified-colleges.mjs --database=$db --file=data/verified/nirf-2025-cohort-5.json

Static rows: 24 + 32 + 39 + 45 + 44 = 184 NIRF 2025 historical category identities. Ranked import may insert real matching category-ranking records; not an institute-wide rank claim. Preserve existing profiles. No placements, fees, seats or admission status inferred by identity import.

    node scripts/import-verified-institution-identities.mjs --database=$db --file=data/verified/official-institution-identities-1.json
    node scripts/import-verified-institution-identities.mjs --database=$db --file=data/verified/official-institution-identities-2.json
    node scripts/import-verified-institution-identities.mjs --database=$db --file=data/verified/official-institution-identities-3.json
    node scripts/import-verified-institution-identities.mjs --database=$db --file=data/verified/official-institution-identities-4.json
    node scripts/import-verified-institution-identities.mjs --database=$db --file=data/verified/official-institution-identities-5.json

Static rows: 17 + 19 + 16 + 15 + 15 = 82 Government rank-neutral profiles. Every preview must report rankings:0. Exact issuer campus and source provenance, no inferred course category/rank/score/approval.

    node scripts/import-verified-nongovernment-institution-identities.mjs --database=$db --file=data/verified/official-nongovernment-institution-identities-1.json

Static rows: 19 official Private/Deemed identity references. Every preview must report rankings:0.

For these MJS jobs, use the fresh reviewed preview's digest field as --expect-digest and append --apply and --backup-dir for this specific job, e.g. (placeholder is deliberately invalid):

    node scripts/import-verified-colleges.mjs --database=$db --file=data/verified/nirf-2025-cohort-3.json --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir="$backups\nirf-cohort-3"

Use the identical importer and file for apply. The verified backup includes the relevant BSON collection snapshots, and post-commit ID counts must match. When no eligible changes remain, record a verified no-op rather than force insertion.

## 2. Existing official examination data and programme relations

Official exam import was previously committed (36 events and 9 updated summaries); run only a fresh read-only preview to confirm no unexpected drift. Existing schedules and editor records retain precedence.

    npx tsx scripts/import-official-exams.ts --database $db

TS scripts use separated flag/value syntax, output sha256, and require --expect-plan-sha and --backup <new absolute file>. Other TS cohort2 uses reviewedPlanSha. Example (only after live plan review, placeholder invalid):

    npx tsx scripts/import-official-exams.ts --database $db --apply --expect-plan-sha REVIEWED_64_HEX_DIGEST --backup "$backups\official-exams-plan.ejson"

Programme relation import follows the institution identity import, never before. The three pinned cohorts contain 97 reviewed exact programme references, not all necessarily live-insertable; 191 other currently staged programme source references are display-only, not a relation import. Each applies its exact canonical name/category, source, duration and mode mapping, and preserves protected existing records. Unknown modes remain unknown.

    node --import tsx --conditions=react-server scripts/import-verified-programmes.mjs --database=$db --file=data/verified/programmes-1.json
    node --import tsx --conditions=react-server scripts/import-verified-programmes.mjs --database=$db --file=data/verified/programmes-2.json
    node --import tsx --conditions=react-server scripts/import-verified-programmes.mjs --database=$db --file=data/verified/programmes-3.json

Apply only fresh reviewed digest and unique backup dir as in step 1. A relation must map to an exact active published college/course identity and retain provenance. Verify newCourses, newRelations, collegeCourseLinks and skipped records. The programme importer does not support --validate-only CLI; use its existing unit tests or exported validateData in an offline node module, never a live dry-run solely to check JSON structure. Native node alone cannot resolve the TS model alias imports; the tested node --import tsx --conditions=react-server command is required for programmes and loan providers.

## 3. Optional exact programme fee evidence and exam family associations

After relations have actually been committed and verified, preview the two importer-ready exact relation-targeted fee cohorts. The combined programme file list is a single comma-separated value (no spaces).

    $programmes = 'data/verified/programmes-1.json,data/verified/programmes-2.json,data/verified/programmes-3.json'
    node scripts/import-verified-programme-fees.mjs --database=$db --programmes=$programmes --file=data/verified/programme-fee-evidence-1.json
    node scripts/import-verified-programme-fees.mjs --database=$db --programmes=$programmes --file=data/verified/programme-fee-evidence-2.json

Importer-ready candidate schedules: 26 + 17 = 43 (104 + 120 exact components). The third manifest programme-fee-evidence-3.json contains 12 separate reviewed **source-only** schedules, not approved for this importer. Structural rehearsal rejects cohort3 (Exact mapped programme evidence not in original cohort); leave it display-only unless a separate exact importer mapping is reviewed and tested. Thus 55 is the static relation-targeted evidence count, not the live importable count. No annualFee/totalFee/hostelFee promotion. Existing same programme/cycle/campus evidence preserved without overwrite. Apply each separately with its live digest and unique backup dir; preserve exact programme files and arguments. Missing/ambiguous/inactive relation is a blocker, not a reason to manufacture one. Additional rank-neutral and private source-only fee/hostel references are not relation imports.

    node scripts/import-verified-programme-exams.mjs --database=$db --file=data/verified/programme-exam-associations-1.json

Static evidence: 37 reviewed programme exam-family associations, 6 exact exam identities, 7 deferred source routes. No exam creation or exam reference removal. Independently preview and apply only if existing exact source-provenanced programme relation and exam family are verified. No linked admission eligibility, current cycle or deadline inference. Review exceptions and post-commit linked-identity verification. MJS fee/association supports offline snapshot previews, but offline digests never authorize live apply.

## 4. Scholarship, funding and editorial catalogue

These are separate independent data jobs; still execute serially if running other imports. The first scholarship plan may propose exact source-based corrections to two pre-existing matching records rather than inserts; inspect every update and preserve edited unrelated data. Subsequent cohort is insert-only. No unsupported award amount, deadline, personal eligibility or open claim.

    npx tsx scripts/import-official-scholarships.ts --database $db
    npx tsx scripts/import-official-scholarships-cohort2.ts --database $db

Source manifest coverage 10 + 10 schemes. Use fresh sha256 for first and reviewedPlanSha for cohort2; TS flags --apply --expect-plan-sha and unique --backup absolute file. Verify actual inserted/updated plan; post-preview should be empty for successfully applied records.

    node --import tsx --conditions=react-server scripts/import-verified-loan-providers.mjs --database=$db --file=data/verified/loan-providers-1.json

Seven verified identity-only official lender portals. Review any exact protected provider collision. No loan product, rate, amount, term, collateral, eligibility or approval claims. Apply as MJS with fresh digest and unique private backup directory only if actual new eligible records exist.

    npx tsx scripts/import-official-editorial.ts --database $db

Ten source-linked original article/news records. TS fresh sha256, new absolute backup file, review any expired news or conflicting source cycle before apply. No copied source bodies, and no overwriting existing editorial records. If a scheduled news expiry is already past at the time of actual import, do not treat it as a current headline; defer applicant-facing presentation pending review.

## 5. Explicitly NOT ready for live write

The two resource metadata preview packages have 24 official exam source links and 12 official institutional handbook/reference links. Both use only offline metadata snapshots, no MongoClient and no --apply. These are not migration commands or live public resource counts. Exact source-reference schema and separate public issuer link guard must be deployed before any controlled draft insertion plan is implemented; institutional admission-guide is not recognized by exam-only gate. No copying PDF, exam paper or copyrighted body, no inferred practitioner access/price/login entitlement. Never force these through generic seed/admin row creation.

    npx tsx scripts/preview-official-resources.ts --snapshot <private-complete-resource-identity-snapshot.ejson>
    npx tsx scripts/preview-institutional-resources.ts --snapshot <private-complete-resource-identity-snapshot.ejson>

Only use once their packages are merged. Source-only placement/campus facilities/recognition/curriculum/programme/aid/contact/admission notices are intentionally served by exact source fallback and are not writable migration manifests. Do not manually invent database rows from these static fallback objects.

## Structural rehearsal (no database)

The five ranked and five Government-rank-neutral manifests, one Private/Deemed manifest, fee cohorts 1–2 and programme-exam associations passed their built-in validate-only path. Loan providers passed validate-only with the TS loader. Pure validateData on programme cohorts 1–3 yielded 30, 30 and 37 exact references using that same loader. These are structural checks, not live row counts. Fee cohort3 is intentionally excluded from the apply runbook because current importer mappings refuse it.

## 6. Verify outcome and deployment

For each job preserve the verified backup, expected plan digest, exact applied counts, post-commit result, skipped identities and remaining blockers in private operator audit. Verify real published profile counts and status in MongoDB and representative exact source pages using the independently confirmed deployment commit. Re-run read-only preview on each completed job: expected remaining changes zero, or explicit retained protected conflicts. Do not confuse static source catalogue or generated page count with actual live DB rows. Verify resource and predictor surfaces remain honest when data absent; no demo restoration. Ensure cache/deployment refresh follows only normal admin/release mechanisms, without weakening access fences or changing users/leads/bookings/payment/analytics history. Keep backups outside checkout; clear temporary credential environment after operation.

If any preview reports unexpected scope, any transaction/backup fails, or network drops, stop the specific job. Existing verified records and source-only website functionality remain available; preserve a clear pending blocker rather than applying guesses.
