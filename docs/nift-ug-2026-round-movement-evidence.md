# NIFT UG 2026 observed regular-round movement

Uses existing reviewed exact-cell manifests only, no new external rank claims:
- `data/verified/nift-ug-2026-round1-2-orcr.json`: 699 Round 1 and 464 Round 2 rows; canonical matrix SHA256 `02ad4ac44aa96de74865bc47b878abf8dfd86054bbc921a2bf1c0616842eaf81`.
- `data/verified/nift-ug-2026-round3-orcr.json`: 247 Round 3 rows; table SHA256 `a51d679b69595e0106a58ad7f8daad26f046ace17b3f0c29584f695deed988e0`.
- Official [NIFT UG opening/closing ranks](https://admissions.nic.in/NIFT/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdcz9ilgefwIQSQ1SdToHtc94zdbjP9DOMpW41HcAxyDnd) and [NIFT archive portal](https://nift.admissions.nic.in/or-cr/). Existing sources reviewed 2026-12-26 IST; rank basis literal Common Merit Rank; exact-cell validators and original serials remain unchanged. SPOT, PG and lateral-entry data excluded.

Fixed comparisons account for every target and prior row. Match only exact campus, programme, quota and allotted category labels, no fuzzy aliases or NRI Sponsored/ordinary programme mixing. Source raw ranks with integer decimal formatting (e.g. 313.0) may be evaluated without changing the display; noninteger endpoints (e.g. 1406.5) are withheld, never rounded. A duplicate/ambiguous scope abstains.
- Round 1→2: 462/464 matches; 2 missing prior; 237 prior-only.
- Round 1→3: 244/247 matches; 2 missing prior, 1 noninteger, 454 prior-only.
- Round 2→3: 216/247 matches; 30 missing prior, 1 noninteger, 247 prior-only.
- NIFT Bhubaneswar B.Des Fashion Design, All India Open, Round 3 serial 1245, displayed 1406.5 both endpoints, no numerical comparison.
- NIFT New Delhi B.Des Knitwear Design, All India Open, Round 1 serial 371 close 492 → Round 3 serial 1379 close 313.0, signed difference -179.
- Exact ordinary B.Des Fashion Design / All India Open: R1→R3 10/11 eligible, median absolute 342.5, mean absolute 441.4, signed mean +113.4; R2→R3 10/11 eligible, median absolute 115.5, MAE 273.3, signed mean -107.9.

Metrics are descriptive historical movement in one counselling cycle, not held-out model accuracy, future cutoff, vacancy, eligibility, a predicted admission probability, or confirmed enrolment. Display separate exact programme/quota/category; no pooling errors across these scopes. Earlier-only and missing later results do not imply unavailability. The server-rendered route accepts only exact supported filters, has no personal score/rank input, and maximum 24 source cards per exact scope. Source links and original serials retained. No runtime fetch, DB writes, candidate information or third-party services.

Focused tests `tests/unit/lib/nift-ug-round-movement.test.ts` and `tests/unit/app/nift-ug-round-movement-page.test.tsx`.
