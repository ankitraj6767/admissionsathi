# NEET UG 2025: selected AIR observations, strict historical bounds only

Reviewed 2026-12-28 IST. The [NTA 14 June 2025 original result announcement index](https://neet.nta.nic.in/document/nta-declares-the-result-nta-scores-rank-of-the-national-eligibility-cum-entrance-test-neet-ug-2025/) links the official [result press release, page 16, table (m)](https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/06/2025061472.pdf#page=16). The result PDF contains other tables; only the separately published ten aggregate AIR/mark observations are retained, no candidate names, identifiers or individual result rows. The [2025 bulletin page 73](https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/02/2025020754.pdf#page=73) describes merit ordering based on marks with successive tie-break criteria. These observations refer to the original June release, not all possible subsequent revised scorecards; the issuer lists a [later result notice for concerned candidates](https://neet.nta.nic.in/document/declaration-of-result-of-concerned-candidates-for-national-eligibility-cum-entrance-test-ug-2025-pursuant-to-the-order-of-the-honble-high-court-of-madhya-pradesh-indore-bench-reg/). No candidate records accessed or used for that later notice.

Exact table (m):
| AIR | Marks |
|---:|---:|
|50000|502|
|100000|464|
|150000|433|
|200000|405|
|250000|380|
|300000|357|
|350000|336|
|400000|316|
|450000|298|
|500000|281|

For a ranked candidate in the same 14 June release, the closest higher mark observed at rank H must precede the candidate. The closest lower mark observed at rank L must follow the candidate. Thus the logical inclusive bounds are H+1 to L-1, conditional on being ranked, with no extrapolation. An equal-mark anchor cannot bound a tie and is discarded as a constraint; use the adjacent strictly higher and strictly lower marks. For example, 464 marks has observed anchor AIR 100000, but the historical bracket is 50001–149999; neither the point observation nor a tie-break rule is enough to identify an individual's AIR from marks alone. At 502 or 281 no two-sided bounds (equal anchor at edge), and all marks outside 282–501 abstain. The method covers 220 integer marks, not 220 verified sampled candidate ranks, and there is no held-out model, calibrated confidence, or future forecast.

## Rejected distribution evidence

Page 16 table (l) publishes 11 score-range counts: 144–200:303040; 201–250:198346; 251–300:157952; 301–350:126935; 351–400:105578; 401–450:88239; 451–500:69503; 501–550:39521; 551–600:10658; 601–650:1259; 651–686:73. These sum to 1101104. The same release [page 4, table 8](https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/06/2025061472.pdf#page=4) reports 1101151 candidates in 686–144 qualifying range. Difference 47; the cause is not resolved. No assumption about missing or duplicate candidates, no exact cumulative distribution, no use of the eleven counts for AIR bounds. Source discrepancy disclosed in route. Do not use unofficial 2024 marks/rank tables or the July 20 2024 centre-wise individual marks, which predate revised July 26 results and do not provide compatible final ranked population aggregates. No candidate-level data selected, processed or stored.

2024 appeared total 2333297 includes 135 UFM (unfair means) cases; other NTA tables exclude those cases and use 2333162, as expressly explained in [July 26 revised release](https://www.nta.ac.in/Download/Notice/Notice_20240726203431.pdf), note after state-wise table. NTA [2026 key data summary](https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/07/202607161539405935.pdf#page=1) uses inclusive appeared total; it matches the existing qualification evidence, now annotated. Both 2025 observations and 2026 threshold bounds remain separate, no cross-year rank equating. Existing 2026 formula/counts unchanged.

Public page is noindex SSR with ten server-rendered source cards. Score inspection is a small browser-local React component: no form, URL query or navigation, storage, network call, telemetry integration or database writes. No candidate identifiers or precise interpolated AIR.
