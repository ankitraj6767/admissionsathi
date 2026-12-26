# NMC medical postgraduate programme matrix (2026–27)

**Reviewed on:** 27 December 2026. **Issuer / document:** National Medical Commission, updated PG Broad Speciality seat matrix, notice of 6 November 2026. Official PDF: https://nmc.org.in/whats-new/download/1884. SHA-256: `2c6365c0166506a2b50f2a0ed7572986d8baa479e1a70276455370fd202003be`.

The circular and accompanying notices occupy physical PDF pages 1–7; the printed table runs on physical pages 8–231 (224 printed table pages). Extracted by PyMuPDF geometrically: horizontal ruled row boundaries extending across the entire table, x-coordinate column boundaries, and each word's vertical centre assign text to a single printed cell. Text is reconstructed in visual line order; wrapped cells are joined with spaces. This matters because PDF internal text order splits repeated institution, state, code and seat cells into separate blocks. All serials 1–10,476 are continuous and unique; the total 68,305 seats precisely reproduces the last printed footer. The final row is GJ/042/P/5, M.S. Otorhinolaryngology/ENT, 3 seats. No missing rows. 718 distinct printed code labels (including two provisional stand-alone labels), 754 distinct code/name/state/category tuples (not institution count), 62 exact printed course-title strings. 10,358 broad speciality, 117 diploma and one long-duration course entry. Seven rows use exactly the unusual printed codes `1-New PG Stand` and `2-New PG Stand`; these are not conventional institution codes. Original spelling and abbreviated state labels are retained and not auto-normalized to canonical records.

The data file uses a compact table representation: `institutions` tuples [code, reported name, reported state, reported category], `programmes` and `courseTypes` exact strings; `records` tuples [serial, physical PDF page, institution tuple index, title index, type index, reported approved seats]. The JSON logical digest is independently pinned and server-only validation rejects changes. A separate 13.5 KB exact profile snapshot contains only the 105 matched records; its independently pinned validation and unit test compare every matched programme fact back to the full registry. Unrelated college profile routes do not import the 294 KB complete matrix. Row lookup stays on the server; search accepts bounded plain terms, exact source state, type and code; results are capped at 24 rows per page. No client bundle includes the full dataset.

## Profile panel

Exact profile match only (source ID marker, name, city, state, official website, ownership, published status, not deleted). Five institution identities reviewed against existing institution manifests, 105 source programme rows total:

| NMC issuer code | Catalogue source identity | Programme rows |
|---|---|---:|
| TN/008/P/4 | IR-D-C-45654 — Christian Medical College, Vellore (not Ludhiana) | 27 |
| UP/048/G/1 | IR-N-U-0523 — King George's Medical University, Lucknow | 27 |
| MN/003/G/1 | issuer-rims-imphal | 25 |
| ML/001/G/1 | issuer-neigrihms-shillong | 15 |
| PG/UP/06/G/1 | IR-D-N-33 — Sanjay Gandhi PG Institute of Medical Sciences | 11 |

The remaining rows are source-only. Do not match other institutions by name similarity, infer parent/constituent campus affiliation, or auto-create generic course documents. NMC source scope is not a complete INI/AIIMS postgraduate matrix. The regulatory approved intake shown is a dated snapshot, not admission availability, vacancies, current recognition status or individual eligibility. The issuer explicitly allows subsequent MARB/competent authority revisions. The source does not establish tuition, duration (other than any literal source title), curriculum, placements, cutoffs or exact quota distribution.

General guidance links to the official NBEMS NEET-PG information page (https://natboard.edu.in/viewnbeexam?exam=neetpg) and MCC PG counselling page (https://mcc.nic.in/pg-medical-counselling/). The admission panel states the general NBEMS eligibility framework only; the date-specific cutoff and quota authority must be independently verified from the official bulletin. It does not assert every listed programme is NEET-PG (the long-duration source record is not in the five exact profile groups) or every seat is MCC-controlled.

## Integration

- `/official-medical-pg-programmes` bounded server-rendered official source explorer.
- `<NmcPgProgrammeEvidence college={college} view="courses" />` or `view="admissions"` can be added to corresponding exact College profile tabs; automatically returns null when identity does not match.
- Link from Courses/Medical discovery with an explicit source-only label. Do not increase published canonical course/college/seat counts using this manifest.
- No database writes or automatic exam associations; no live availability inference.
