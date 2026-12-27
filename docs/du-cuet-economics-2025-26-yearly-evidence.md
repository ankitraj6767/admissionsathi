# DU CUET Economics UR: two reviewed allocation cycles

This narrow evidence lane intentionally abstains from prediction error, cross-cycle score conversion and numerical model training. Official CLAT 2025 indexes were discoverable but the archive returned HTTP 503 and the attempted issuer-hosted first-list PDF HTTP 403. No CLAT 2025 cutoffs or candidate data are included.

## Sources

- [2025–26 University of Delhi Round I minimum allocation score table](https://admission.uod.ac.in/2025/userfiles/downloads/2025/19072025_CutOff_UG_Round_One.pdf): 89 physical pages; exact source SHA-256 `3383b283333648d0456b96ee48312782dafca3a0cdda4a32ff4197eaa1cf3249`.
- [2026–27 University of Delhi Round I minimum allocation score table](https://admission.uod.ac.in/userfiles/17072026-CutOff_UG_Round_One_compressed.pdf): existing verified 58-page dataset, SHA-256 `72cda4997ed60c5ae1cfa58ceefaddd47084db6cf0b147e011994a6f414c8f5f`.
- [2025 NTA CUET UG information bulletin](https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2025/03/2025030146.pdf#page=7), physical pages 7, 14, chapter 12 and normalization appendix VI.
- [2026 NTA CUET UG information bulletin](https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf#page=7), physical pages 7, 15, chapter 12 and normalization appendix VI.

Both bulletins announce 50 questions per subject test, +5/-1 marks, and separate within-cycle multishift normalization. Neither establishes score equating across the two cycles. The allocation tables also have distinct category headers and label conventions: for example, 2025 `B.Com (Hons.)` vs 2026 `B.Com. (Hons.)`, 2025 `OBC` vs 2026 `OBC-NCL`. These are not automatically mapped.

## Exact scoped coverage

The tracked 2025 manifest contains all 40 literal `B.A. (Hons.) Economics`, `UR` observations (39 physical pages). Grid extraction with pdfplumber validates the 27-cell table structure; independent Poppler layout extraction verifies each source serial and printed numeric sequence. Each stored score retains source precision and physical page. The current source has 40 matching exact programme/UR college labels. All 40 match literally across years and have numeric values; no fuzzy identities, other category models or candidate records.

Examples: Aryabhatta College 2025 row 42 p.3 = 751.8966907; 2026 row 31 p.2 = 727.8201. Shri Ram College of Commerce 2025 row 1172 p.68 = 908.9028325; 2026 row 1078 p.44 = 897.4357.

The read-only page `/du-cuet-economics-yearly-evidence` displays both literal source values and links, with unmatched-label and blank evidence safeguards. It deliberately does not imply that differing annual normalized scores represent forecast error or a comparable rank change. Programme eligibility and annual allocation conditions are not inferred.

## Reproduce

```sh
python scripts/extract-du-2025-economics-ur.py path/to/official-2025-pdf data/verified/du-cuet-2025-round1-economics-ur.json
node --conditions=react-server --import tsx --test scripts/du-cuet-economics-yearly-evidence.test.mjs
```
