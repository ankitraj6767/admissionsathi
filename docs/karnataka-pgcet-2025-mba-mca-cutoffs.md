# Karnataka PGCET 2025 MBA/MCA source rank explorer

Official Karnataka Examinations Authority aggregate cutoff PDFs, directly retrieved from the [KEA PGCET 2025 archive](https://cetonline.karnataka.gov.in/kea/pgcet2025) on 27 Dec 2026 IST. Coverage: **12 official PDFs, 234 pages, 3,048 printed programme/seat-type rows, 5,758 published numeric cutoff rank cells, 20,150 printed dashes (null), and 487 distinct programme-specific KEA college codes**. Those codes are not a count of distinct campuses, and no canonical college/course binding is inferred.

| Round / scope | MBA numeric cells | MCA numeric cells |
|---|---:|---:|
| First, Rest of Karnataka | 1,515 | 1,049 |
| First, 371(j) Kalyana Karnataka | 305 | 224 |
| Second, Rest of Karnataka | 1,277 | 861 |
| Second, 371(j) Kalyana Karnataka | 224 | 164 |
| Final, Rest of Karnataka | 91 | 48 |
| Final, 371(j) Kalyana Karnataka | 0 | 0 |

Exact sources:
- First round [MBA RoK](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_B_Rkannada.pdf), [MBA Kalyana](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_B_Hkannada.pdf), [MCA RoK](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_C_Rkannada.pdf), [MCA Kalyana](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_C_Hkannada.pdf).
- Second round [MBA RoK](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_B_R_FIN.pdf), [MBA Kalyana](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_B_H_FIN.pdf), [MCA RoK](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_C_R_FIN.pdf), [MCA Kalyana](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_C_H_FIN.pdf).
- Final round [MBA RoK](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PGCET_2025_FIN_R_B.pdf), [MBA Kalyana](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PGCET_2025_FIN_H_B.pdf), [MCA RoK](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PGCET_2025_FIN_R_C.pdf), [MCA Kalyana](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PGCET_2025_FIN_H_C.pdf).

Source-native scope and safety: the source says cutoff rank by exact programme, round, seat-type and category column; it does not support a national AIR, marks or percentile conversion, a probability or a next-year projection. A dash is unreported, never zero or evidence of seat availability/rejection. The two final Kalyana documents contain no numeric values at all; this is shown honestly. Printed source code casing and names retained; multi-line programme labels rejoined without inventing a title. NSB Academy B360 prints an identical MBA label twice with distinct row values; [first RoK page 20](https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PROF_CODE_B_Rkannada.pdf#page=20) visually confirms GM 12,868 and 30,230 in separate rows. Both preserved by source ordinal with ambiguity warning and personal comparison disabled. No candidate PII or individual result list retained.

The extractor verifies exact first-page title, seat type, each printed column header, page count and generated timestamp on every page, source college codes, rank cell count, row totals and source SHA-256. Runtime validates exact document URLs and source hashes, row SHA-256 pins, category columns, positive integers or null, ordered source page/row ordinal, numeric-cell totals. Source URLs are direct issuer HTTPS and page anchors are generated only from validated page numbers.

Route /karnataka-pgcet-historical-ranks is server-paged 36 programme rows and supports bounded college/programme search, exact round/programme/seat type/category and optional printed-dash filter and rank sort. Noindex query variants; base canonical. Rank comparison is optional local state for a selected exact source category, limited to currently visible page and same 2025 programme rank list, never placed in URL, stored or submitted. No admission probability or eligibility is returned. The comparison is disabled for unresolved duplicate programme labels.

Reproduction: save official PDFs above as first_R_B.pdf, first_H_B.pdf, first_R_C.pdf, first_H_C.pdf, second_R_B.pdf, second_H_B.pdf, second_R_C.pdf, second_H_C.pdf, R_B.pdf, H_B.pdf, R_C.pdf, H_C.pdf. Run:
    python scripts/extract-karnataka-pgcet-2025-cutoffs.py --source-dir /path/to/source --output /tmp/karnataka-pgcet-2025-mba-mca-cutoffs.json
    node --import tsx --conditions=react-server --test scripts/karnataka-pgcet-historical-ranks.test.mjs
    npx vitest run tests/unit/app/karnataka-pgcet-historical-ranks-page.test.tsx

No DB writes or live publication. Recommended historical guide index entry: Karnataka PGCET MBA/MCA, KEA, 2025 first/second/final rounds, published cutoff ranks, exact seat types and categories; route /karnataka-pgcet-historical-ranks.
