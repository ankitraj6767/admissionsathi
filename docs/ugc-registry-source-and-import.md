# UGC institution listing expansion — source scope and operator guide

**Retrieved 27 December 2026 (India time)** from the University Grants Commission's public HEI listings:

- [Colleges under sections 2(f) and/or 12(B)](https://www.ugc.gov.in/colleges): directly fetched and parsed the 11 displayed columns, 14,996 sequential source rows. No campus media or college website column appears in this source.
- [Universities listing](https://www.ugc.gov.in/universitydetails/university?type=LZ1FUMk6U2JWGNLvhWfVSA%3D%3D): this first-party public interface provides a **View All** button. Its page script requests the [public View All table endpoint](https://www.ugc.gov.in/universitydetails/Getuniversity_details?unitypeID=0); 1,307 displayed source records. The snapshot retains only the rendered name, address, PIN, state, UGC designation, type, listed URL and source record ID. No unrelated response fields are retained. No personal contact details, credentials, institutional employee records or internal metadata were collected into the snapshot.

## What shipped

- **1,500 selected actual college table entries across 35 source state/UT labels**, plus all **1,307 university source entries across 34 labels**, totaling 2,807 **source records**. The college subset prioritizes rows with explicit city+PIN address atoms matching prior source-backed city metadata, unambiguous names within the source state, a clearly mappable management label, and a listed address and affiliation. Remaining selections round-robin states, prioritizing district/year/management present and source order. College source serial numbers are snapshot positions, not issued institution identifiers. University IDs are registry record IDs, not asserted national identification numbers. Expect source names/addresses that may reflect older or overlapping identities. We do not claim 2,807 distinct fully verified operational campuses, 2,807 live DB rows or 2,807 active admissions.
- **/official-institution-catalogue**: server-only source assets, 24 records per page, bounded query and state/type facets. No full dataset is serialized to browser. It displays official listing facts and secure listed university URLs, with direct source links and an explicit caution that the institution listing does not establish programme, campus, admission cycle, eligibility, accreditation or current approval. No fake fees, placements, ranks, course/exam relationships, photos, videos, or broad verified badge.
- **1,305 preliminary source-eligible draft profile candidates** (986 colleges, 319 universities) after excluding separately reviewed IGNOU cohort 6 and enforcing exact address city/PIN evidence, explicit mappable ownership, prior reviewed-cohort identity/domain collisions, source duplicate name/alias overlap, and shared-domain/ambiguous locality guards. The actual live insertable count is **not known** until an authorized live read: the planner requires an exact active state and city reference and skips protected existing records and ranking identities (including archived/deleted/editor-owned records). The candidates are not a new public profile count. No institution URLs are made up; colleges without a recorded URL have no website field. UGC listed university URLs must satisfy the ordinary HTTPS allowlist, not be silently upgraded from non-HTTPS.

Data files are under `data/verified/ugc-registry`, with a manifest of source URLs, retrieval date, observed and selected counts, whole-source normalized row digests and each compact shard's SHA-256. The hashes establish artifact integrity and reproducibility for this reviewed snapshot; they do not constitute proof of future source freshness or that every institutional claim is true outside the table's stated scope. The original source pages remain authoritative.

## Evidence extraction and replay

The college HTML table uses 11 columns (in source order): serial, name, affiliation, address, district, state, designation, establishment year, teaching level, management, aid. Normalize rendered whitespace to one space and trim. Do not modify the original spelling, affiliation, dates or other facts. Save just these string-column rows as JSON arrays.

For university evidence, extract **only** the eight fields displayed by the public interface and source row ID mapping into objects with keys `id,name,address,pincode,state,status,type,website` (corresponding to `ID,uni_name,address,Zip,state,status,uni_type,url`). Do not persist or inspect unrelated fields. The builder requires this exact allowlist. It rejects any additional keys. Keep temporary evidence private, outside the production repository, and discard unnecessary raw payloads.

Replay offline (requires Python 3; no network or DB calls in this command):

    python scripts/build-ugc-registry-snapshot.py --college-rows <public-college-table-only.json> --university-rows <public-university-table-only.json> --retrieved-on 2026-12-27 --out <new-empty-directory>

The versioned source snapshot currently has 19 shards. The generator writes only a new empty directory. Confirm exact shard hashes and review any later source changes before accepting a new manifest or shard count; do not auto-publish from a refreshed or modified source. A future changed snapshot is a separate review.

## Safe canonical draft import: live operation requires current reviewed evidence

First perform offline validation:

    node --conditions=react-server --import tsx scripts/import-ugc-registry-identities.mjs --validate-only

No DB connection. Prints exact static source counts, structural candidate counts and excluded reasons. For 2026-12-27, 1,305 source prechecked canonical candidates; **no live rows were written during development or testing**.

Under authorized private live DB connectivity, use a temporary MONGODB_URI kept outside git, logs and messages, and explicitly verify intended database. Test the following **read-only preview**:

    node --conditions=react-server --import tsx scripts/import-ugc-registry-identities.mjs --database=admissionssathi --limit=50

Review each exact selected name, state, postal city/PIN atom from the source address, independent prior state/city reference, ownership, listed website (if any), source URL, slug, live conflict/skip counts, and plan digest. Live exact matching does not auto-merge, rename, reactivate, overwrite or delete anything. It refuses ambiguous/inactive geography and does not manufacture locality records. Previously reviewed geographical records may need their separately approved importer run first. No ranking or curriculum association is inferred.

Only after reviewing that exact bounded plan, apply it to a **new private backup directory outside the checkout**:

    node --conditions=react-server --import tsx scripts/import-ugc-registry-identities.mjs --database=admissionssathi --limit=50 --apply --expect-digest=<fresh-reviewed-digest> --backup-dir=<new-private-absolute-dir>

The transaction re-reads the live snapshot, compares the reviewed digest, obtains a verified backup of affected identity collections, inserts with deterministic new IDs, and checks exact postcommit inserted review state. At most 100 per reviewed batch. Never loop apply, reuse a digest, force a merge, or publish generated profiles in bulk merely because the source appears in a regulatory table. A changed snapshot requires a new preview; a backup or postcommit verification failure requires inspection, not an automatic replay.

**Publication is separate.** Drafts have `status: in_review`, `isVerified: false` and no publishedAt, no claimed approvals, rankings, current admission, fees, courses/exams, or media. Review the actual campus identity and any source gaps in the permission-checked existing admin publication workflow before publishing; preserve the source note and no fabricated facts. If a student-facing identity profile is published after review, missing facts must remain “Not recorded” until backed by an institution/counselling/regulator source with exact cycle/scope. Do not count review drafts as public profiles or current programme approvals.

## Media and additional details

This source does not contain media. A campus photo or video can be added later only if the exact institution identity and media usage permission/licence (or user-owned material) are established, with attribution/source. Do not copy competitor content or relabel generic campus stock photography as the institution. Link to official campus/virtual tour pages when media cannot be safely republished. Likewise add official course/exam references and programme, fee, placement and seat facts only with exact institution/programme/cycle provenance. A regulatory identity entry alone cannot establish those relationships.
