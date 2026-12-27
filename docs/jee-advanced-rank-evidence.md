# Source-backed JEE Advanced score/rank planning

Reviewed 27 December 2026 (IST). This is a historical conditional rank-range tool, not a prediction of actual admission or a guaranteed future AIR.

## Evidence

The result tables in the six official Joint Implementation Committee reports on https://jeeadv.ac.in/reports.html provide sampled aggregate marks at published Common Rank List (CRL) ranks. Every edition here uses 360 aggregate marks. The manifest contains only rank and score pairs (no candidate identifiers or names).

| Edition | Unique rank/score anchors | Source PDF page |
|---|---:|---|
| 2021 | 300 | [18](https://jeeadv.ac.in/reports/2021.pdf#page=18) |
| 2022 | 284 | [19](https://jeeadv.ac.in/reports/2022.pdf#page=19) |
| 2023 | 261 | [18](https://jeeadv.ac.in/reports/2023.pdf#page=18) |
| 2024 | 261 | [19](https://jeeadv.ac.in/reports/2024.pdf#page=19) |
| 2025 | 337 | [23](https://jeeadv.ac.in/reports/2025.pdf#page=23) |
| 2026 | 302 | [24](https://jeeadv.ac.in/reports/2026.pdf#page=24) |

1,745 source anchor pairs. Identical repeated printed ranks are de-duplicated; skipped ranks are not filled. Hashes identify the retrieved PDF bytes. Preserve source ranking semantics: CRL, not category rank; even a valid aggregate score does not establish subject-wise qualification.

## Model and evaluation

- For each year, a score lies between the last sampled rank with strictly higher marks and first with strictly lower marks. The inclusive conditional interval retains tied scores. Scores at or below the last observed score, or above the top score, return no finite range.
- Frozen reference envelope: 2021–2023. Use the min lower and max upper from these three year-brackets; constrain to observed common support in 2021–2025 (110–314).
- Calibrate using only the 382 of 598 reported 2024–25 anchors within common support; 216 outside the supported domain are excluded. The largest observed multiplicative boundary miss was 1.7154615384615384. Widen both bounds conservatively.
- Independent 2026 evaluation: 183 of 302 reported anchors were evaluated, with 119 outside support. All 183 evaluated anchors fell inside the interval; uncalibrated 39/183. Median calibrated interval width: 12,492 ranks. This is **one held-out year**, and correlated sampled anchors are not independent Bernoulli trials. No claim of 100% future coverage, statistical confidence or individual rank accuracy is warranted.
- For an entered score, show how many held-out 2026 anchors actually have those exact marks, and how many fall inside the interval. A score with no exact sampled anchor is explicitly untested at that score, even inside common support. These counts are descriptive, not independent trials or accuracy percentages.
- Example 150 aggregate marks: planning interval 992–9,436, conditional on rank-list eligibility. Broad ranges are a consequence of historical difficulty variation, not a precision problem to hide.
- Reject whole invalid input rather than truncate a pasted value to a different valid score.
- Never extrapolate beyond 110–314 for the calibrated range. Six per-edition historical brackets can still appear individually inside their own observed domain.

## Other exams

JEE Main session-normalized scores do not directly determine AIR. NEET UG/PG and CLAT marks-to-rank require verified rank/marks distributions and year-specific score scale. CUET programme-specific subject/merit scores and university admission criteria vary. CAT percentile alone cannot predict IIM admission; shortlisting depends on institution-specific rules, sections and candidate profile. The /rank-evidence page points to existing source-linked historical explorers and official counselling records instead of fabricating these missing conversions. Specific evidence includes DU UG Round 1 2026 minimum allocation scores, MCC PG Round 2 2026 final allotment, and CLAT UG Round 1 2026 provisional allotment. Historical evidence is neither a future cutoff nor a guarantee.

No live DB writes/push, no training from fake demo data. Computation is local and requires no account or submission; no score is sent by the estimator. This tool does not modify the existing rule-based college predictor engine.
