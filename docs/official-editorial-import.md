# Official editorial content: December 26, 2026

This manifest contains eight original practical admission guidance articles and two dated news posts. The sources are authority portals, linked bulletins or official agency publications, not scraped commercial content. Every section has at least one validated issuer reference. The source collection was checked on 26 December 2026 (IST); unknown dates or incomplete releases are not inferred from past years. NEET and CUET 2027 dates are not claimed, GATE future dates are tentative, NIRF 2025 is an explicitly named historical methodology example, JoSAA/CSAB 2026 rules are historical orientation, and NSP and XAT news are date-stamped snapshots. These are not an official determination of an applicant's eligibility.

## Read-only preview and approved application

- Put the authorized MongoDB connection in the secure environment (never log credentials). Review the publication intent and source manifest before preview.
- Preview: `npx tsx scripts/import-official-editorial.ts --database <database>`.
- The preview reads only existing content slug/title metadata and exact exam relationship metadata. It computes a digest from the proposed deterministic inserts, warnings, and complete validated manifest hash.
- Review each slug and warning. Apply only after explicit review:
  `npx tsx scripts/import-official-editorial.ts --database <database> --apply --expect-plan-sha <reviewed_sha256> --backup <new_absolute_private_path_outside_repo>`.
- This is **insert-only**. No deletion or overwriting. Any existing slug or normalized title, including a draft or archived record, is skipped even if it belongs to a previous run. Only an exact, published 2027 exam slug and short name is linked; absent, archived, incorrectly dated or nonunique exams are left unlinked. No fabricated author account, reviewer, event timestamps, popularity counts, or college relationships.
- The authoritative data is in the manifest. HTML is constructed from escaped strings and allow-listed official HTTPS links rather than arbitrary imported HTML. Publication timestamps are assigned only when the transaction inserts documents. News expiry is an internal display date and is not an application cutoff. Read time is estimated from the actual written words; views and clicks start at zero.
- The importer creates and reads back a new private BSON backup of all intended records and deterministic IDs, then re-plans inside a majority-write snapshot transaction. If the plan changes or transactions are unsupported, it stops rather than falling back to direct writes. A fresh post-apply preview should propose zero insertions.
- For rollback, compare inserted IDs and all substantive fields against the saved backup and later editorial activity; remove only unchanged imported records after explicit review. Never delete a collection.
- Publish the site cache/static directory updates only after a successful import review. If production Atlas is unavailable, make no claim that the articles are already published; wait for authorized access, then preview and apply.

Test: `npx vitest run tests/unit/scripts/import-official-editorial.test.ts`.
