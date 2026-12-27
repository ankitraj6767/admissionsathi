# Exact medical college historical rank deep links

Reviewed identities only; no database write, rank import, programme-acceptance claim or fuzzy matching.

The existing `scripts/mcc-neetug-cutoff-dry-run.mjs` pins two independently reviewed exact Round 1 source-to-college slug, institution label, programme and NIRF source-ID correspondences. This navigation crosswalk reuses only those exact institution identities. Official source context is independently corroborated by the existing reviewed `data/verified/medical-admission-routes-2026-27.json` matrix references and the NIRF cohort institution identity manifests.

- AIIMS Delhi: `all-india-institute-of-medical-sciences-delhi-new-delhi`, IR-D-N-15, MCC matrix institute 200502, literal result label AIIMS, New Delhi,ANSARI NAGAR EAST, AUROBINDO MARG, NEW DELHI 110029. MBBS Open Seat Quota, matrix PDF p.39; nine observed aggregate groups. The separate foreign-country quota result group is deliberately not included in the deep link.
- Maulana Azad Institute of Dental Sciences: `maulana-azad-institute-of-dental-sciences-delhi`, IR-N-C-28507, MCC matrix institute 200451, literal result label Maulana Azad Institute of Dental Sciences, New Delhi,MAMC Complex, B.S. Zafar Marg, New Delhi. BDS All India (matrix p.52, five groups) and Delhi University Quota (matrix p.53, six groups) have separate links. Maulana Azad Medical College and affiliated nursing labels are not equivalent.

The historical result source is the official MCC [2026 Final UG Round 1 notice](https://mcc.nic.in/document/final-allotment-result-for-round-1-of-ug-counselling-2026/), exact source PDF SHA-256 `946f8102b582479151b82a72c469523f8c9ce13922378b6ba3402bedb5d1d9d5`. Matrix references establish the independent institutional code and the cited source quota; they do not establish current vacancies or admission.

A college cutoff profile shows the corresponding exact source navigation only when its canonical slug, name, reviewed NIRF marker, website, city, state, ownership, published state and explicit nondeleted flag all match. No alias/constituent or partial name match. Exact MCC dictionary filter `institution` is separate from free-text `q`; a complete issuer label can exceed the 80-character institution search cap. Any unknown/repeated/malformed label fails closed. GET form and paging keep the explicit filter; clearing it is deliberate and visible. The links preselect programme and quota but never an allotted category or a candidate rank.

Historical observed allotment groups are not guaranteed eligibility, access to a reserved seat, current availability, admission odds or a cutoff import. No live DB mutation or profile reconciliation is performed. Other sites, campuses, medical or counselling routes are not inferred.
