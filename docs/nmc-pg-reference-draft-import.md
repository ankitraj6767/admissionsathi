# Safe NMC postgraduate medical reference draft import

This runway stages the **105 exact source rows for five existing profile identities only**, not the 10,476-row source explorer and not 105 standalone generic courses. Both the full reviewed matrix and 105-row subset are hash-pinned and cross-checked against each other and the original exact canonical institution manifests. The original 6 Nov 2026 issuer PDF is source-pinned.

## Why a separate source-reference draft

Current Course requires a canonical category, exact level, duration months and label; its default study modes include Full Time. CollegeCourse requires a canonical Course ID and a duration label, and its scalar totalSeats field is not expressly a dated regulator-approved-intake snapshot. The NMC matrix does not establish duration, delivery mode, tuition, admissions-open state, exam route or live seats. Existing reviewed generic medical/dental mappings do not establish exact MD/MS specialty Course identities. Marketing names or similar specialties must not be substituted. Therefore this importer writes **only** `officialmedicalpgprogrammereferences` draft documents with explicit source identity, source date/year/serial/PDF page and approved-intake snapshot; a canonical published institution ID is included only after exact full fingerprint match. It never updates `courses`, `collegecourses`, `colleges`, denormalized counts, admissions flags or exam relationships.

An exact existing *published medical postgraduate Course* with literal source programme name and unique identity can appear in dry-run `courseReviewCandidates` only. It is not saved to the registry or linked automatically. Existing active/inactive relations are reported for review, not overwritten. Diploma taxonomy is not automatically mapped to generic Diploma or Postgraduate level. Future canonical promotion must have independent institutional programme duration, delivery mode and admissions evidence, explicit per-programme IDs, exact existing relation collision checks, an admin review gate and separate approved write operation.

## Operation

Set the temporary credential through the operator's environment (do not put credentials in flags, repository, backups or logs). Execute from the repository with Node runtime loader:

```sh
node --import tsx --conditions=react-server scripts/import-nmc-pg-programme-references.mjs --database=admissionssathi
```

Dry-run is always the default and aborts its snapshot transaction with no writes. Review the exact digest, five matched profiles, 105 matched rows, zero conflicts, candidate count and ready=true. A non-ready dry-run is only a diagnostic; even if some rows match, no partial apply is allowed. Duplicate name/state or source marker, stale/archived/deleted identity, different ownership/site/city/state, changed source fingerprint, source data drift and conflicting existing draft rows fail closed. No fuzzy aliases, current occupancy inference, or profile creation. If no matching Course exists, that is expected; source-only records remain valid.

Only after explicit approval, use a **new** private backup directory outside the checkout (parent must already exist), and the reviewed digest:

```sh
node --import tsx --conditions=react-server scripts/import-nmc-pg-programme-references.mjs --database=admissionssathi --apply --expect-digest=REVIEWED_DIGEST --backup-dir=/private/operator/path/new-nmc-pg-backup
```

Recomputes the plan/digest in a snapshot transaction, compares exact database name, expected source hashes and projected current catalogue identity records. Requires five exact profile anchors / 105 rows / zero conflicts. Writes the prior entire draft collection snapshot and planned inserted identities as EJSON/JSON in 0700 directory, 0600 files, with SHA-256 manifest, verifies the backup contents, and inserts only deterministic missing draft IDs in the dedicated collection with ordered writes. Existing identical draft rows are no-ops; differing rows, unexpected keys in this source edition, or missing exact anchor require manual review. After commit rereads registry and identity snapshot and verifies all 105 unchanged. It never automatically retries an ambiguous commit. No live DB access or application occurred during preparation.

The separate source explorer and profile evidence panels are still static official source references. This draft collection is intentionally not consumed by canonical public routes. The permission-gated read-only admin workspace at `/admin/programmes/coverage/nmc-pg` distinguishes the pinned 105 source rows from current stored draft coverage; its optional bounded comparison checks exact current institution identities and draft shapes. Unknown draft fields are flagged without exposing their names or values. This is a non-transactional diagnostic only, never an approval digest, importer execution, or canonical promotion. Canonical promotion remains future work; snapshot transactions cannot prevent a separate later catalogue identity edit. Do not expose draft counts as live course counts.

Tests:
```sh
node --import tsx --conditions=react-server --test scripts/import-nmc-pg-programme-references.test.mjs
```

Tests use deterministic source fixtures and mock transaction/backup path; they are not a claim that production database access or MongoDB replica-set transactions were exercised.
