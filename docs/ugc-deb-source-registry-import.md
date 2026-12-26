# UGC-DEB programme source registry: exact additive import

This deliberately imports *source listing references*, not generic Course
documents or active CollegeCourse relationships. The July 2026–27 UGC-DEB
manifest contains 2,809 distinct source facts; each stores the original
institution name, state, institution type, programme title, source mode,
source level (nullable), academic year/session, official source link,
retrieval date, pinned manifest hash and all duplicate source snapshot row
numbers. Multiple listing modes remain separate. No uniform duration,
fees, seats, exam requirements, eligibility, admission status, ranking
or outcomes are inferred. There is no mutation of existing courses,
colleges, CollegeCourse relations, categories or user data.

## Reviewed crosswalk

`data/verified/ugc-deb-july-2026-crosswalk.json` contains 31 exact
case/whitespace-normalized name + state identities matched uniquely against
the eleven existing reviewed NIRF, government/issuer and private/deemed
institution manifests. These match 372 source listing records. No campus
alias, fuzzy match or unknown identity is extrapolated. An actual
`institutionReferenceCollegeId` is stored only if exactly one all-status
candidate exists and independently matches the full reviewed source
fingerprint: exact canonical name, city, state, website, published
nondeleted status, and exact NIRF/issuer source note marker. Duplicate
or modified identities fail closed.

The UGC table's exact title MASTER OF BUSINESS ADMINISTRATION and PG
level are linked only as a *generic degree label reference* to the existing
reviewed MBA canonical identity (144 source listings, of which 20 also
have reviewed institution candidates). Existing course name, slug,
category, level, duration, publication and deletion status must all
match, and the existing active IIM Bodh Gaya programme evidence must
also match its reviewed institutional identity and exact source URL.
Other course titles stay source-only. This does not claim that generic
course details or the IIM's full-time evidence apply to online/ODL
programmes. The registry reference is **not** a CollegeCourse foreign
key or admission entitlement.

These candidate counts are not live database counts. A dry-run computes
the **actual** match and insert counts with the current database. Missing
canonical references do not cause the source listing itself to be fabricated;
they remain separate source-only records with review needed.

Crosswalk canonical JSON SHA-256:
`1cbf4fb98567d281ebce05afcb162baea901c73b48b4aabd217a6db252c05acb`.

## Preview and apply

Set the authorized temporary MongoDB URI in the process environment,
not in command-line arguments or committed files. Preview:

    node --conditions=react-server --import tsx scripts/import-ugc-deb-programme-list.mjs --database=YOUR_DB

The preview is a read-only snapshot transaction. Inspect exact source
listing count, candidate and actual canonical reference counts,
unchanged entries and conflicts. If any existing source registry record
differs, stop and review rather than overwrite it. Preserve existing
records even if later canonical linkage becomes possible.

After reviewing the exact printed digest and a new private backup
directory outside the checkout, a separately authorized apply is:

    node --conditions=react-server --import tsx scripts/import-ugc-deb-programme-list.mjs --database=YOUR_DB --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir=PATH_TO_NEW_PRIVATE_DIRECTORY

The only collection written is `officialprogrammeofferings`. The import
uses a deterministic unique string `_id` in that isolated collection,
backups of its exact pre-write contents and planned IDs, a reviewed
digest covering source/crosswalk, complete read projections and exact
plan, majority-write snapshot transaction, and post-commit exact
fingerprint checks. Existing differing rows are always preserved and
cause apply to abort (no partial inserts). Repeat unchanged imports
are no-ops. If the transaction/collection creation is unsupported or
the commit result is ambiguous, verify the actual outcome; do not
blindly retry. Canonical linkage disagreements must be reconciled in a
separate explicitly reviewed migration rather than silently changing a
stored record.

## Admin review

`/admin/catalogue-quality/ugc-deb-programmes` is permission-gated to
staff with all of college.read, college.update and course.read. It
shows packaged source coverage vs potential exact reviewed canonical
identities. The default view reads no source registry; the optional
`?check=1` view checks only fixed known source IDs, caps row sizes
and time, and shows exact stored fields, missing records, protected
conflicts, source-only records and recorded canonical reference counts.
A recorded canonical reference is **not** revalidated independently
by that UI; the CLI's reviewed dry-run is the full current target
fingerprint comparison. Database failures and incomplete snapshots
are unavailable, not zero.

No real MongoDB connection or live write was performed by the
implementer. The tests include a transaction-shaped fixture to verify
guardrails, not a substitute for actual Atlas verification. Run:

    node --conditions=react-server --import tsx --test scripts/import-ugc-deb-programme-list.test.mjs
    node node_modules/vitest/vitest.mjs run tests/unit/lib/official-ugc-deb-programmes.test.ts tests/unit/lib/ugc-deb-programme-coverage.test.ts --maxWorkers=1
