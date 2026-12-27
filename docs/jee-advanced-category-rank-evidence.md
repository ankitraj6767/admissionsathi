# JEE Advanced exact category rank evidence (reviewed 28 December 2026)

Historical rank-list inspection, not a 2027 forecast, eligibility determination, category conversion or a claim of future precision. The four ordinary category lists are kept separate from CRL and CRL-PwD. No candidate identifiers, personal scores or admission odds are collected; inspection is browser-local, no URL query, form submission, persistence or new network request. Server validates the pinned source manifest and sends only compact precomputed historical ranges, held-out counts at exact supported scores, edition qualifiers and source links. The official tables are aggregate reported rank/score samples, not a full rank distribution.

## Primary source and scope

Official Joint Implementation Committee annual reports: https://jeeadv.ac.in/reports.html . Each PDF is linked directly at the literal category table start and the final qualifying marks. The same downloaded PDFs independently matched the existing official CRL manifest hashes. All use 360 aggregate marks. The 2026 official rank-list rules are at https://jeeadv.ac.in/documents/IBEnglish_2026.pdf#page=50 ; 2025 criteria at https://www.jeeadv.ac.in/IBEnglish_2025.pdf#page=48 . Entry in the exact rank list depends on both papers and applicable subject-wise minimums, among other eligibility rules.

| Year / direct report | GEN-EWS pages/points | OBC-NCL | SC | ST | CRL-PwD | Qualifying minima page (EWS/OBC subject,aggregate; SC/ST/PwD subject,aggregate) |
|---|---|---|---|---|---|---|
| [2021](https://jeeadv.ac.in/reports/2021.pdf) | 20/53 | 21/91 | 22/35 | 22/12 | Not extracted | 15 (5,56; 3,31) |
| [2022](https://jeeadv.ac.in/reports/2022.pdf) | 20/51 | 21–22/94 | 23/45 | 24/17 | Not extracted | 15 (5,50; 3,28) |
| [2023](https://jeeadv.ac.in/reports/2023.pdf) | 20/55 | 21/92 | 22/52 | 22/18 | Not extracted | 14 (7,77; 4,43) |
| [2024](https://jeeadv.ac.in/reports/2024.pdf) | 20/55 | 20/94 | 20/58 | 21/20 | 21/3 | 15 (9,98; 5,54) |
| [2025](https://jeeadv.ac.in/reports/2025.pdf) | 24/64 | 24/126 | 25/61 | 25/22 | 25/3 | 17 (6,66; 3,37) |
| [2026](https://jeeadv.ac.in/reports/2026.pdf) | 26/63 | 27/121 | 28/71 | 29/26 | 29/4 | 17 (7,82; 4,46) |

Extraction is limited to the aggregate tables after the CRL table and before Question Paper Analysis. With Poppler pdftotext -layout, identify literal headings (2022 uses Aggregate Total with [list] Rank; others Aggregate Total Marks with Different Ranks in [list]); pair numerical columns rank, marks in each row; verify heading and final data row's PDF page, exact monotonic ranks ascending and marks nonincreasing, 1..360 marks. Deduplicate identical repeated printed ranks only: 2022 SC [4001,30] and 2023 GEN-EWS [3501,92]. No odd, conflicting, nonmonotonic or out-of-range rows remained; no candidate data copied. The 27 exact table scopes yield 1,406 distinct aggregate pairs: EWS 341, OBC 618, SC 322, ST 115, CRL-PwD 10. Per-PDF SHA-256, exact direct URLs, page range, duplicate and final minima are pinned in data/verified/jee-advanced-category-score-anchors.json and independently validated in the server library. Fixture byte SHA-256 4b004c2ca6e0cb107afa92eb7498cc8a58937dd511de4730fb6b6b4f454d9a44; compact JSON SHA-256 278e92439a41155fe4e5b6a8572e05464a87a1ad934c7a172d7a170186ac8d6b. Full source PDFs are not stored in repository.

## Independent past-only interval rule

The protocol is recorded in jee-advanced-category-rank-preregistered-method.md. Each exact ordinary list independently uses 2021–23 reference brackets and only 2024–25 calibration; 2026 held-out outcomes do not adjust the rule. A strict higher-score anchor implies a rank after that anchor; a strict lower-score anchor implies a rank before it. Tie-equal anchors do not resolve rank. At the top observed mark, lower bound is 1. The lowest observed score and any lower score have no finite upper bracket. To obtain the prior-only interval, require common supported marks across all five prior years, envelope reference brackets and multiply outward by the largest one-sided prior miss factor. No interpolation or clamping to an assumed rank population. The CRL-PwD table has too few source anchors and no same-scope early history for a fit; only edition-specific historical bounds, no category-PwD/preparatory inference.

| Rank list | Common support | Prior calibrated/total (excluded) | Widening factor | Held-out inside/tested/total (excluded) | Unwidened inside/tested | Distinct tested scores | Median widened width |
|---|---|---|---|---|---|---|---|
| GEN-EWS | 99–292 | 76/119 (43) | 1.7830434783 | 36/36/63 (27) | 3/36 | 36 | 2717.5 |
| OBC-NCL | 99–299 | 134/220 (86) | 1.8335416667 | 70/70/121 (51) | 4/70 | 55 | 4633 |
| SC | 55–243 | 83/119 (36) | 1.77 | 48/48/71 (23) | 1/48 | 40 | 3023 |
| ST | 55–184 | 25/42 (17) | 1.7157142857 | 16/16/26 (10) | 1/16 | 16 | 1027.5 |

No held-out miss within supported sampled anchors. The deliberately broad widths, substantial coverage exclusions, very low unwidened coverage and only one held-out year mean these are not future confidence estimates or admission probabilities. No pooled percentage. Within a supported mark interval a particular mark may have no sampled 2026 outcome; disclose per-entered-score sampled/untested distinction. Use actual official rank card for college comparison. Qualification minima are not seat cutoff.
