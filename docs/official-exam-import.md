# Official 2027 exam identity and dates import

This migration is conservative and non-destructive. The reviewed JSON covers exactly 15 existing published exam identities and 36 exam-date events for the 2027 cycle. Each dated claim has an issuer URL, precision, and tentative indicator. No eligibility, fee, cutoff, result date, or admission guarantee is fabricated. Seven identities have no verified 2027 calendar. Dates in 2026 for CLAT, AILET, INI CET and registration windows are part of the relevant 2027 admission cycle.

## Operator workflow

1. Use the securely supplied MongoDB environment. Never put credentials in commands, logs, or source control. Verify intended database name. Run read-only preview:

       npx tsx scripts/import-official-exams.ts --database <database-name>

2. Review each proposed field, event, and warning, including tentative dates. The source manifest `data/verified/exams-2027-official.json` retains exact official URLs. Explicitly empty dates are not stale guesses; refresh against authority announcements.
3. If the preview is approved, run with its exact SHA and a new private, absolute backup path outside the checkout:

       npx tsx scripts/import-official-exams.ts --database <database-name> --apply --expect-plan-sha <sha256> --backup <absolute-private-new-path>

4. The importer verifies the BSON backup by hash and round-trip, re-plans within a snapshot transaction, and stops on drift. It requires a transaction-capable database; no fallback. It prints a fresh post-commit preview; unchanged reruns have no mutations. The backup contains all modified exam preimages and complete intended inserted rows; keep it private. To roll back, first audit subsequent edits, then restore only unchanged affected exam preimages and remove only unchanged inserted IDs in a transaction. Do not replace whole collections.

## Safety and publishing

- Existing published rows must match the exact original slug, short name, name, and year 2027. No creation of exams, publication of drafts, renaming, or changes to editor-controlled unrelated fields.
- Existing editorial website, authority, and overview values take precedence unless exact known blank or seeded placeholders. Existing independently managed dates or changes to previously imported event rows halt event import for that exam; no deletions or overwrite.
- Date-only events are stored at midnight India Standard Time for calendar representation, not as claimed times. Confirmed timed events use explicit IST offsets. Do not treat tentative dates as enrollment deadlines. Multi-session and tentative dates remain in ExamDate records, not single summary dates. Only confirmed single-exam dates populate empty legacy date summaries; AILET's issuer-confirmed result date may populate an empty result field.
- GATE future schedule and BITSAT application form target are explicitly tentative. The CLAT 2027 UG counselling hold notice is linked, not represented as an active prior schedule. CAT, NIMCET, NEET, CUET and GPAT must not be filled with old dates. The 2027 cycle's organizing IIM and NIT are intentionally unspecified.
- Existing hardcoded public overrides may take precedence over these records; they must be independently reconciled against the same evidence when updating the UI. This script does not change those configs. Admin sees source descriptions and imported dates.
- Source review date: 26 December 2026 (IST). Re-check official issuer notices regularly and before future publication.

Unit validation: `npx vitest run tests/unit/scripts/import-official-exams.test.ts`.
