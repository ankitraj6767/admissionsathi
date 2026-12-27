# MCC NEET PG 2026 final Round 2: separate observed fresh and upgraded rank evidence

[MCC final Round 2 result notice](https://mcc.nic.in/document/final-allotment-result-for-pg-2026-round-2/) links the [official final result PDF](https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/11/202611202051238408.pdf). Also listed by MCC [current PG events](https://mcc.nic.in/current-events-pg/), distinct from the archived provisional result. Reviewed 28 December 2026 IST. PDFInfo: 1,709 pages, 9,345,364 bytes; SHA-256 `e869568f6d3e823b17e24f5db3c15807300b35dd7000575156cf453165450fa9`.

The PDF title explicitly identifies NEET-PG Counselling Seats Allotment -2026 Round 2. Its rotated table has distinct Round 1 and Round 2 columns. Geometry extraction identifies the exact current Round 2 quota, institute, course, allotted seat category and remarks; the Round 1 cells, candidate roll numbers, candidate category and option numbers are deliberately skipped. All 36,824 consecutive source serial/rank pairs across 1,708 data pages were independently reconciled against a second Poppler layout extraction. No individual serial/rank list is retained.

| Literal source remark / scope | Count | Treatment |
| --- | ---: | --- |
| Fresh Allotted in 2nd Round | 10,890 | Included only when all explicit current fields exist |
| Upgraded | 9,618 | Included only when all explicit current fields exist |
| Retained | 8,585 | Excluded; not a new or upgraded allotment |
| Not Allotted. | 4,292 | Excluded; no current allotment fields |
| Did not opt for Upgradation. | 1,790 | Excluded; no current allotment fields |
| Did not fill up fresh choices. | 1,438 | Excluded; no current allotment fields |
| Fresh Allotted in 2nd Round, AFMS rank annotated | 167 | Excluded; separate secondary-rank scope |
| Upgraded, AFMS rank annotated | 32 | Excluded; separate secondary-rank scope |
| Allotted, no current Round 2 fields | 12 | Withheld; nothing inferred from Round 1 |

All 20,508 included records group into 13,567 exact issuer quota, institution, course and allotted-category identities. Each group stores only observed first/last overall rank, source page endpoints, fresh count and upgraded count. Source-specific NRI and other quota labels remain exact; these are not eligibility claims. No specific candidate AFMS rank or private applicant fields are emitted.

Route: `/neet-pg-mcc-round2-historical-ranks`. Compact server-only source manifest, 24-row pages, exact scope selection and local compatible overall rank confirmation. A fully loaded filtered selection can be narrowed to rank at or better than the last observed rank. A partial page never extrapolates its counts across other pages. No applicant rank is stored or transmitted.

The Round 2 cohort is purposefully distinct from the Round 1 and retained allotment cohorts. Observed rank endpoints are not complete admission ranges, current vacancy or seat availability, future forecasts, probabilities or guarantees. The current events listing of Round 3 seat/vacancy documents is not a final Round 3 result.

Reproduce using private temporary source file (PyMuPDF and Poppler required):

```sh
python scripts/extract-mcc-neetpg-2026-round2.py --pdf /private/tmp/official.pdf --output /tmp/mcc-neetpg-2026-round2-ranks.json
```

No raw PDF, candidate records, or database imports are committed.
