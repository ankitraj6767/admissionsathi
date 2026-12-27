# MCC NEET UG 2026: second special stray vacancy round for MBBS

Official [final result notice](https://mcc.nic.in/document/final-allotment-result-for-second-stray-vacancy-round-of-ug-counselling-2026-for-mbbs/) links the [16-page PDF](https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/12/20261215976763153.pdf). Its literal PDF heading is NEET-UG Counselling Seats Allotment -2026 Second Special Stray Vacancy Round For MBBS. Reviewed 28 December 2026 IST; 44,532 bytes, SHA-256 `0b9f4df224e0b689f49ea5f464a9762668d3a3f6d4749dd1ea7cc11c93f84b58`.

- Two legend pages and 14 table pages; all 275 consecutive source serials and strictly increasing positive reported ranks reconciled individually in memory against independent Poppler layout extraction. No serial/rank pairs emitted.
- All 275 rows have exact plain Allotted remarks; no additional priority/secondary-rank annotation or unallotted row in the reviewed source. The extractor fails closed if an unreviewed remark, scope, count or hash changes.
- 26 exact aggregate groups across 26 issuer institution labels, all MBBS: 270 records in Self-Financed Merit Seat, five in All India quota; allotted category totals: 270 Open, two SC, two Open PwD, one OBC. Thirteen groups have one observed allotment. Institution labels are not deduplicated canonical IDs. No candidate roll number, candidate category, name, individual result row, hidden priority or choice number is retained.
- Included observed extrema 27,298 and 1,194,877. These are endpoints of the observed allotments in this particular later round, not a nationwide rank or eligibility range.
- Local complete-set scope search/filter, compatible overall-rank confirmation and exact observed historical comparison. Every group has first/last source PDF page links; no user-entered rank is stored or transmitted. The exact round and quota/category must remain separate from Round 1, other rounds, state counselling or any current vacancy matrix.
- A recorded allotment is not confirmed enrolment, a currently available seat, admission guarantee, future predicted cutoff or probability. This unusually restricted late round is dominated by self-financed seats and is not representative of all MBBS admissions.

Reproduce (private source PDF temp path; PyMuPDF and Poppler required):
```sh
python scripts/extract-mcc-neetug-2026-second-special-stray.py --pdf /path/to/official.pdf --output /tmp/mcc-neetug-2026-second-special-stray-ranks.json
```
No raw PDF or candidate records committed. No database import.
