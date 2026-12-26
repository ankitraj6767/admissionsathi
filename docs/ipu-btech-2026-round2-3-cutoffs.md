# GGSIPU B.Tech code 131 historical cutoff evidence (2026–27)

Reviewed source snapshot: 27 December 2026 IST. The official archive publishes aggregate programme/category Min Rank and Max Rank tables. No candidate-level records are included in this dataset.

- [Issuer cutoff archive](https://ipu.admissions.nic.in/cut-off-2026-27/page/2/)
- [Round 2 PDF, listed 19 July 2026](https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/07/20260719585730887.pdf)
- [Round 3 PDF, listed 25 July 2026](https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/07/20260725953655180.pdf)
- [Issuer admission route notice](https://ipu.ac.in/Pubinfo2026/nt290126515%20%289%29.pdf#page=1)

| Source round | PDF pages | Programme rows | Printed category columns | Populated pairs | Annotated | Reversed annotated | Blank |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2 | 5 | 120 | 21 | 763 | 173 | 17 | 1757 |
| 3 | 6 | 120 | 23 | 733 | 158 | 14 | 2027 |
| Total | 11 | 240 | (round-specific) | 1496 | 331 | 31 | 3784 |

Rows repeat programmes across rounds and category cells; these are not unique institutions or individual admissions. Category codes and literal source cells are retained. Blank cells are not zero and are not shown as numerical cutoffs. Extracted ranks are positive integers as printed; priority annotations (including incomplete annotations and reversed numeric endpoints) are preserved without correction. Only 1,165 unannotated ordered pairs qualify for optional ordinary comparison after the visitor confirms their rank-list basis and selected category. The source's programme notice says JEE Main Paper I is primary, with CUET after exhaustion of the JEE list, but the cutoff reports do not explicitly identify every displayed rank's basis. Do not infer AIR, category-rank equivalence, current eligibility, availability, marks-to-rank, or probability. No MongoDB write or canonical rank dataset conversion.

To reproduce locally with pdfplumber installed, download the exact issuer PDFs above into a private temporary source directory named `btech-r2.pdf` and `btech-r3.pdf`, then run:

```sh
python scripts/extract-ipu-btech-2026-ranks.py --source-dir /path/to/source --output /tmp/ipu-btech.json
node --import tsx --conditions=react-server --test scripts/ipu-btech-historical-ranks.test.mjs
```

The extractor validates page/table structure, headers, serial continuity, category column counts and every nonblank cell. Source-file SHA-256 and canonical normalized row SHA-256 are pinned in `src/lib/ipu-btech-source-pins.ts`; server validation fails closed on mismatches. Source links retain exact PDF page. The UI pages at 36 cards per server-rendered page, comparison is local only, and filtered variants are noindex.
