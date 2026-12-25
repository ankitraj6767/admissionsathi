# Public course career evidence audit
The career overview, career subpage and specialisations share a read-time safeguard. No database changes, editor data edits, or mass deletions are performed.

## Exact historical seed fingerprints
Original fixture data lives in `src/db/seeds/data/course.data.ts`; generation templates are in `src/db/seeds/seed-catalog.ts`. Existing `scripts/cleanup-demo-catalog.ts` already performs reviewed exact-field cleanup.
- A course salary carrying the exact note `Illustrative demonstration range.` is expressly illustrative. It is never presented as an observed salary. Other positive finite figures remain visible as recorded and not independently verified; no currency or pay period is assumed. A zero without context is not evidence of zero pay; contextual explicit zero remains a recorded value. Missing, malformed and reversed bounds are not displayed as valid ranges.
- Exact generated career prose requires matching original seed slug and exact name plus both generated HTML paragraphs. Suppress only that exact prose; changed editor guidance remains visible.
- Exact original recruiter array requires the same seed identity plus generated career HTML or exact original overview. Changed arrays or edited provenance/context remain visible, relabelled as recorded organisation names, not confirmed recruiter relationships or current vacancies.
- General job-role arrays remain as example roles to investigate; they are not proof of paid employment, registration, professional qualification or job eligibility.
- Specialisation fixtures need exact parent seed name/slug, matching specialisation name/slug/courseName, exact generated description and career scope and exact original salary bounds. Only that verified fixture salary is hidden. Exact generic domain career scope with identity and generated description is omitted; amended fields are preserved. Repository projection explicitly includes the identifiers needed for the safe match.
- Career guidance links to the source-linked `/career-explorer`, with no job, salary or placement guarantees.

## Other generic course data: audit only
The following are exact potential seed placeholders, not facts about a specific university. They are documented for a reviewed future sweep rather than broadly deleting valid editor content:
| Field | Exact original generator/template | Safe policy |
|---|---|---|
| Overview | Original two paragraphs with matching seed name/duration/level/category and `DEMO_DATA_NOTICE` | Existing exact cleanup replaces it with a neutral editor-facing description. Retain changed prose. |
| Eligibility | Original first paragraph “Candidates must have completed the qualifying examination with the minimum aggregate prescribed by the university or regulator.” plus generated generic one-line exam/merit paragraph | Generic advice, not institution-specific criteria. Verify current official prospectus by programme/institution/exam cycle before assigning any exact marks or mandatory exam. |
| Admission process | Exact generated four-step ordered HTML list from `seed-catalog.ts` | Generic sequence only, not a confirmed application flow. Preserve genuine revisions. Prefer programme-specific sourced admissions links. |
| Syllabus | Exact one-paragraph “The curriculum is delivered across semesters with core papers, electives, laboratory work and a final-year project or internship.” | Generic placeholder, not actual curriculum. A source-linked handbook is required for claims about actual modules. |
| Fee range / highlights / FAQ | Exact seed amounts plus demonstration note or generated exact fee highlight/FAQ | Already targeted by prior exact-seed cleanup. Avoid blanket suppression of verified zero fees, actual edited figures or other FAQ answers. |
| Entrance exam links / roles / skills / duration / modes / specialisation names | Seed arrays without unique provenance marker | Not sufficient evidence for broad deletion. Require official programme-level verification and keep real editor content. |
| Specialisation salary notes | No structured note, currency, period or source fields | Exact compound fixture match above. Other values labelled unverified; don't treat as current salary forecasts. |

To support verified salary outcomes later, add a structured evidence record identifying issuer, source URL, cohort/academic year, currency, pay period, metric basis and population. No historical reported median should become a universal future salary.
