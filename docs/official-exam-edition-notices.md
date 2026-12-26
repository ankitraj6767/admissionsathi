# Exact later-edition and date-precision exam notices

Review: 27 December 2026 IST. Two issuer pages were downloaded directly and SHA-256 recorded.

- [UID 2027–28](https://uid.edu.in/admission/) explicitly announces Tier I UID DAT online on January 3 and 4, 2027, campus-specific Tier II months and general-route qualifying conditions. The original 2026 UID identity remains one family. The newer notice is visible separately on the source detail page and catalogue card. No exact Tier II dates, new scholarship amounts or general application status inferred.
- [CMI 2027–28](https://www.cmi.ac.in//admissions/) confirms May 15, 2027 **14:00** start; the date already exists in cohort 2. The preview refines that same date in place, not a second milestone. Application opening is around March 1, with further details expected in February, so it is narrative only rather than an exact deadline.

The exact source-only supplement is validated against catalogue slug, base edition, target edition, source URL and date semantics. Neither existing importer-reviewed manifest nor canonical database is changed. Counts for the expansion cohort register remain unchanged; the newer UID notice is an additional evidence panel, not a new exam or an importer-ready milestone. The catalogue's year filter reflects the base identity source edition; newer notice is linked on that identity card. CMI retains the original baseline record and displays newly verified time precision only for the existing event. This is intentionally separate from publication and migration.

Reproduce with the exact retrieved uid.html and cmi.html issuer snapshots:

    node scripts/extract-verified-exam-edition-notices.mjs /path/to/source /tmp/official-exam-edition-notices.json
    node --import tsx --conditions=react-server --test scripts/official-exam-edition-notices.test.mjs
    npx vitest run tests/unit/app/official-exam-edition-notices-page.test.tsx
