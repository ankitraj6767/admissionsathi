# Verified admissions examination expansion — cohort 1

Reviewed 27 December 2026 (IST). The tracked manifest is `data/verified/exam-identities-cohort-1.json`.

## Scope and evidence

- 49 distinct examinations: 8 issuer-announced 2027 editions and 41 historical editions from 2024–2026. Historical source records are not current registration schedules.
- 63 independent, source-linked date milestones (not counted as examinations), including tentative date windows and time-specific application deadlines.
- 33 official exam-to-course link candidates. The importer links an exact, unique, published Course by slug/name/level only if it is not explicitly demo-marked; missing, altered, unpublished or ambiguous Course rows are deferred.
- 12 source-named institution/programme references in overview text. These are not automatically written into `collegecourses.examsAccepted` or `colleges.examsAccepted`, because that requires a separate exact institutional programme route and identity review. The catalogue college count starts at zero links, not an assertion that no college accepts the exam.

Every identity provides an official issuer URL, the actual reviewed edition, conducting body, broad admission purpose, and explicitly known mode (empty when not sourced). Source URLs are limited to reviewed primary issuer domains. Examples:

- [Maharashtra CET Cell official brochure catalogue](https://cetcell.mahacet.org/cet-3/) and examination-specific 2026–27 brochures. Combined BHMCT/BCA/BBA/BMS/BBM is one exam; MHT-CET streams are not duplicate exams.
- [WBJEEB](https://wbjeeb.nic.in/) exam-specific pages. Historical PUBDET 2025 and PUMDET 2024 retain their own edition. JEMAS PG is officially the 2026 edition even where the issuer lists an early 2027 date, so its cross-year event is intentionally not inserted under the current model.
- [APSCHE state CET directory](https://cets.apsche.ap.gov.in/APSCHE/APSCHEHome.aspx) and exact 2026 issuer booklets. AP LAWCET and AP PGLCET are separately named undergraduate and postgraduate tests, not arbitrary test-paper splits.
- [Kerala CEE KEAM FAQ](https://cee.kerala.gov.in/keamonline2026/pdf/faq.pdf#page=1) identifies engineering and B.Pharm as entrance tests and medical/architecture as different qualifying examinations within common allotment.
- [NTA CMAT revised 20 December 2026 notice](https://nta.ac.in/Download/Notice/Notice_20261220153030.pdf#page=1) explicitly separates ordinary registration, late registration 25–28 December, fee payment and corrections. CUET PG uses the existing source-reviewed pending 2027 notice without inflating exam count.
- [UCEED 2027 dates](https://www.uceed.iitb.ac.in/2027/important-dates), [CEED 2027](https://www.ceed.iitb.ac.in/2027/), [JAM 2027](https://jam.iitkgp.ac.in/), [VITEEE 2027 prospectus](https://vit.ac.in/files/VITEEE/VITEEE_Prospectus.pdf#page=13), and [NID 2027 admission portal](https://admissions.nid.edu/NIDA2027/) support separate genuine exam identities. NID DAT stages and JAM subject papers do not inflate the count.

Do not treat this dataset as a complete 1,000-exam catalogue. Unknown fees, admissions status, eligibility, number of attempts, seats and results are left absent rather than invented. The public renderer links exact issuer evidence and preserves the distinction between tentative and published listed dates.

## Offline quality gate

```bash
node scripts/import-verified-exam-identities.mjs --offline
node --conditions=react-server --import tsx --test scripts/import-verified-exam-identities.test.mjs
```

The public source adapter is intentionally small: `src/lib/exam-identity-issuer-hosts.ts` carries only the exact official hostname associations, not the full 49-exam dataset. Tests verify the adapter against every manifest identity and render all 63 event rows using the actual date-evidence helper.

## Production import (operator only, after code is deployed/reviewed)

Run after the verified course import, with the connection URI injected through a secure process environment, never on the command line, in a log, or in this repository. Configure the intended Atlas database explicitly. Run serially and avoid concurrent catalogue edits/imports. Begin read-only:

```bash
node scripts/import-verified-exam-identities.mjs --database admissionssathi
```

Review the returned source manifest digest, plan SHA-256, exact insert slugs, candidate course associations and all skipped collisions. This never overwrites existing exams, regardless of their publication/deletion status; matching name, short name, prior slug, alias or deterministic identifier is preserved. Existing orphan date relationships also block affected inserts.

Only when the reviewed preview is safe and the operator has a private absolute backup pathname outside the repository:

```bash
node scripts/import-verified-exam-identities.mjs --database admissionssathi --apply --expect-plan-sha <reviewed-sha256> --backup <absolute-private-path-outside-repo>
```

The importer verifies the digest, stores a private immutable BSON/EJSON plan of intended insert identities/relationships, recomputes the same plan inside a Mongo transaction and checks inserted counts after commit. It does not update existing records, delete records or consume user/CRM/account data. It requires a transaction-enabled database. A failed/mismatching preview is a review blocker, not permission to force writes.

After verified import, build/deploy public static directory pages so the new entries become browsable; check the exact published routes and relevant admin access. Do not report candidate counts as live records before that verification. Further exact institution-specific exam links and additional exam families require separately reviewed evidence; do not generate thousands of duplicates to hit an arbitrary target.

## NIFTEE 2027 notice refresh (2026-12-27)
The 14 November revised regular/late application notice, 30 November correction notice (visually checked page 1), 14 December special category notice and 21 December exam city notice supply 14 additional exact milestones. Separate B.Des. Artisan, international, doctoral and regular UG/PG/NLEA application scopes preserve the issuer's distinctions; doctoral test dates are not inferred. The January 10 examination has two published shifts and remains one exam identity. No general re-opening or admit card date is claimed. Total cohort 1 milestones now 63; combined four-cohort source preview 308 milestones and the same 201 identities. The importer still preserves pre-existing/edited canonical identities and never overwrites existing calendars; a separate reviewed update would be needed for already-imported NIFTEE records.
