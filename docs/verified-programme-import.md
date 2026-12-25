# Verified institution programmes: staged import

The 30 rows in data/verified/programmes-1.json carry an official institutional programme source, official admissions URL and evidence date. No price, placement, seat, cutoff, eligibility or current-cycle open/closed claims are staged. An institution must match published NIRF evidence by exact name, city, state, official website and source ID in its existing profile source note. A deliberately reviewed mapping matches a canonical published Course (including category, level, duration, and explicit study mode when provided); ambiguous, missing-category, conflicting or pre-existing CollegeCourse rows are skipped without edits. BA LLB maps to the existing Integrated model level because the evidence explicitly describes an integrated programme. No category is invented for BS Physics; missing/conflicting records appear with reasons in the dry run.

New canonical Course records are limited to the reviewed discipline, verified active category, level, duration and explicitly supported study modes (empty otherwise). A new relation links to the Course and adds its ID to College.courses; each relation keeps the institution's exact programme name and verified evidence. Neither an existing Course nor any previous relation is overwritten. Unknown study mode and admission status remain absent, not filled with defaults. No existing metrics, reviews or programme details are changed; association counts for existing courses/categories are not recalculated by this script.

## Run

Use an authorized temporary MONGODB_URI already available in the process environment. Do not paste or commit credentials. From repo root, preview first (a consistent read-only transaction; no data writes):

    node --conditions=react-server --import tsx scripts/import-verified-programmes.mjs --database=YOUR_DB

Review every proposed Course, CollegeCourse, and skipped blocker. If approved, apply the exact preview digest using a new, empty backup directory outside the checkout:

    node --conditions=react-server --import tsx scripts/import-verified-programmes.mjs --database=YOUR_DB --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir="C:\secure-backups\programmes-import-unique"

Apply requires a replica set or sharded cluster supporting transactions and the actual unique Course slug and CollegeCourse college/course/specialization indexes. The snapshot, source and deterministic plan are hashed; any intervening catalog change aborts before writes. Read-only snapshot EJSON backups for four affected public catalog collections and their SHA-256 manifest are persisted and verified before mutation. Existing backup files are never overwritten. Insertions and association updates are transactional with majority write concern and post-commit presence checks. A failed or ambiguous commit requires operator verification, not blindly rerunning apply.

Offline tests (no database connection):

    node --conditions=react-server --import tsx --test scripts/import-verified-programmes.test.mjs

No live database execution was performed by the implementer.
