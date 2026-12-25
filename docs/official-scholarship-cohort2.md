# Official state and central scholarship programme references, cohort 2

Reviewed 26 December 2026 (India). Ten distinct programme references beyond the
ten NSP programmes in the first manifest; no fabricated grants or application
windows. Maharashtra hostel allowance tracks and West Bengal Kanyashree K3 are
grouped under their parent programmes; Odisha's MMCPY umbrella contains all three
documented sub-programmes in one record. Telangana uses one post-matric family
record. These are reference profiles, not verified live opportunities or an
eligibility matcher. The existing 2026–27 NSP-only student finder remains unchanged.

## Evidence boundaries

- Maharashtra: MahaDBT 2.0 issuer page states new 2026–27 applications start
  1 June 2026, and fresh/renewal route through 2.0. The 1.0 portal's 31 Dec 2026
  notice refers to **2025–26 fresh** or **2023–24 through 2025–26 sent-back
  corrections**. Older DTE fee/hostel department pages establish programme
  identity and broad scope, not ongoing scheme-specific terms or deadlines.
- SVMCM: current issuer portal announces 2025–26 fresh reopening until
  18 Dec 2026. It is not a 2026–27 call or a renewal deadline.
- Gujarat: Gujarati official MYSY FAQ PDF directly reviewed; portal root could
  not be reopened. No current cycle or exact current monetary terms provided.
- Kerala: issuer programme page and 2025–26 portal notice reviewed, with fresh
  provisional rank list and 24 May 2026 renewal deadline. No current fresh call.
- Odisha: department umbrella guideline index, department page, 6 Nov 2025
  historical circular (institution validation deadline) directly reviewed. The
  official application portal returned no readable text on re-open.
- INSPIRE: official SHE-2025 call PDF directly reviewed (only 2025 Class XII
  passers considered, application dates in late 2026). Issuer-indexed portal
  announcement extended closing to 14 Dec 2026 at 23:59 IST, without further
  extension, but portal re-open failed. No claim of an open call or 2026 batch.
- Telangana: official service page directly reviewed, AY 2026–27 fresh/renewal
  routes listed. Fresh application instructions indexed by issuer; could not
  reopen that link. No invented eligibility, amounts or closing date.
- Tamil Nadu: official department programme pages and government institute
  guidance reviewed. Tamil Pudhalvan 2024 Gazette directly reviewed. The
  current cycle/window wasn't independently established.

Every profile uses structured `sourceUrl`, `sourceRetrievedAt` and `sourceNote`,
plus more detailed source-linked context. All amount fields, opening/closing
date fields, structured income/marks, category/sex and programme-level match
fields are omitted or empty. Historical events included solely in explicitly
scoped narrative text cannot be misread as current deadlines by date filters.
The application link points to official issuer information/routing, not a
promise that the current registration form is available. The separate NSP
finder continues to read its ten verified NSP 2026–27 entries only.

## Offline validation and production process

```
node --conditions=react-server --import tsx scripts/import-official-scholarships-cohort2.ts --validate-only
```

No DB access needed for validate-only. To preview when the authorized database
is reachable:

```
node --conditions=react-server --import tsx scripts/import-official-scholarships-cohort2.ts --database DBNAME
```

Review precise insertion list and conflicts. Existing records, even offline,
draft, deleted, archived, custom or edited, are never replaced; known exact
name/slug/alias/source/id collisions are skipped. A confirmed overlap with a
sub-programme also skips its umbrella proposal, requiring manual reconciliation.
The preview digest includes the full collection snapshot; any drift requires a
fresh review. To apply only after reviewing the digest:

```
node --conditions=react-server --import tsx scripts/import-official-scholarships-cohort2.ts --database DBNAME --apply --expect-plan-sha REVIEWED_DIGEST --backup /private/outside-repo/cohort2-backup.ejson
```

Requires an existing unique slug index, verified private mode-0600 BSON EJSON
backup of the exact existing collection and reviewed plan, then transactional
insert-only majority write with snapshot/digest recheck and postcommit
verification. No destructive updates, expiry mutations, promotion of fake
rows, or user records. No DB connection, preview or apply was made while
preparing this package; all tests mock collections and transactions.
