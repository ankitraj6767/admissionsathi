# Exact historical category rank abstention explanations

This change uses only pinned JEE Advanced Joint Implementation Committee
aggregate tables (27 edition/list pairs, 1,406 reviewed source rows).
No model fitting, numerical thresholds, calibration, or held-out interval
values are changed. Qualification is always conditional on appearing in
both papers and exact subject-wise and rank-list criteria.

Across all 27 historical tables and 361 supported *input format* marks
(0–360), an exhaustive evaluation of 9,747 edition/list/mark combinations
classifies 6,367 finite existing brackets and 3,380 abstentions:
- 1,473 marks below the historical official aggregate qualifying minimum;
- 32 at/under the lowest sampled mark but at/above the qualifying aggregate,
  with no finite upper rank bound;
- 1,875 above the highest sampled marks, with no extrapolation.

For example, CRL-PwD in 2025 has qualifying aggregate 37 and lowest sampled
mark 41; 37–41 meets the aggregate condition alone but lacks a lower-score
anchor. 2026 has minimum 46, lowest sample 47. Equality with the lowest
sample is still unbounded; equality with the highest is permitted under
the existing strict bracket. Missing brackets are not a student rank or
individual eligibility determination. A qualifying aggregate never means
qualifying subject marks have been met.

Only two additional aggregate boundary integers per edition are serialized
in the existing compact browser DTO. No raw source rows or personal
inputs, URL submission, network requests, or storage are introduced.
Exact score marks and rank-list scope still require fresh explicit
confirmation after edits. The current exact-score held-out disclosure,
separate rank-list support and broad historical model remain unchanged.
