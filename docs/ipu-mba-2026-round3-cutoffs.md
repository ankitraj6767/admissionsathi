# GGSIPU MBA 2026–27 Round 3 aggregate rank evidence

Official cutoff archive: https://ipu.admissions.nic.in/cut-off-2026-27/. All reports listed 3 August 2026; reviewed 27 December 2026 IST.

| Source route | Official PDF | Pages | Programme rows | Numeric min/max pairs | Annotated | Blank |
|---|---|---:|---:|---:|---:|---:|
| CAT | [20260803571309650](https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/08/20260803571309650.pdf) | 1 | 18 | 36 | 0 | 144 |
| CMAT | [20260803390684111](https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/08/20260803390684111.pdf) | 1 | 12 | 20 | 1 | 64 |
| CET | [20260803290589758](https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/08/20260803290589758.pdf) | 2 | 23 | 61 | 6 | 261 |
| Total | | 4 | 53 | 117 | 7 | 469 |

This is historical GGSIPU MBA code 101, not IIM admission or current seat/vacancy data. Programme rows repeat across exam routes. Source categories, rank list scopes and literal annotations remain distinct; no pooled CAT/CMAT/CET comparison, marks conversion, percentile, national AIR claim, or guaranteed admission. Blank is not zero. Seven priority-annotated cells are view-only. Optional input compares a matching whole rank against unannotated printed Max Rank for the selected route/category, in browser memory only, without storing or submitting it. The reporting tables contain no individual candidate records.

The extraction uses PDF grid geometry; on the university CET PDF page 2, the same glyphs overlap in the text layer. pdfplumber's geometric deduplication preserves a single rendering (cross-checked against visible row 21, source values 1119, 15, 63(VI), 79(VIII), 103 and 1242, 414, 263(VI), 365). This is not arbitrary de-duplication of equal rank digits. Document titles, category headers, serials, source-page counts, exact cells and source SHA-256 are validated. JSON row hashes pin the literal table extraction. No canonical DB insert.

Download the three source PDFs to a private directory named mba-cat-r3.pdf, mba-cmat-r3.pdf, mba-cet-r3.pdf:
```sh
python scripts/extract-ipu-mba-2026-ranks.py --source-dir /path/to/pdfs --output /tmp/ipu-mba.json
node --import tsx --conditions=react-server --test scripts/ipu-mba-historical-ranks.test.mjs
```
