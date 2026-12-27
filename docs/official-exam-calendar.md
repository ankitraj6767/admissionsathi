# Source-only official examination calendar

The /official-exam-calendar route is a server-paged, independent view over the nineteen validated expansion-cohort manifests and the exact UID/CMI supplemental evidence. It does not read the canonical MongoDB catalogue or alter published calendar records.

Current coverage: **900 base source milestones, 1 additional later-edition UID DAT 2027 milestone, 901 displayed milestones, 335 distinct exam families with reviewed dates**. CMI's issuer-confirmed time refines its existing milestone in place (one preexisting milestone, not another row). Neither supplemental evidence nor repeated source dates creates any extra exam identity. Date-less source entries remain discoverable in the identity catalogue.

Search by bounded exam name, short name, alias or issuer; exact reviewed slug deep links (no aliases/guessing), source edition, subject, inclusive overlapping India calendar day range and date position (today or later/past). A reversed date range returns no rows and explicitly asks for correction. Untrusted duplicate/non-scalar dates, unsupported slug, search URL/email, malformed dates and unsupported filters are discarded. Query and pagination variants are noindex with base canonical. Results are 36 server-rendered rows; no full data manifest is passed to client components.

Default ordering shows date windows including today/future dates nearest-first, then past dates newest-first; a stable event identity breaks ties. Source edition differs from calendar day, because an intake may begin in the preceding year. Day-only values retain precision; timed values show IST. Past/future/date-intersects-today labels are only date relationships, not active registration, seats, eligibility, or guarantee. Tentative flags and issuer direct notices stay visible. Source links require exact HTTPS URLs already validated in the source register, noopener/noreferrer. Direct source detail links use validated slug only.

Navigation links from the existing canonical admission-calendar, exam directory, source exam catalogue and individual source detail; no change to existing canonical date board, ICS export or admin publication. Requires the UID/CMI supplement patch, which is separate and source-only.

Validation:
    node --import tsx --conditions=react-server --test scripts/official-exam-calendar.test.mjs
    npx vitest run tests/unit/app/official-exam-calendar-page.test.tsx

No database writes or live deployment in this patch stage.
