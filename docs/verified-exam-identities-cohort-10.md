# Official exam identity cohort 10 (reviewed 27 December 2026)

This batch adds **27 distinct exam families**, **39 exact issuer notice milestones**, **4 candidate canonical course relationships**, and **15 institution/programme references**. Five identities have an explicit 2027 edition; 22 earlier editions are historical evidence. Combined ten-cohort catalogue: **393 distinct families, 620 base milestones (621 including UID edition supplement), 197 candidate course relationships, 244 institution/programme references**. 220 families have at least one dated notice in the official calendar. These counts are source catalogue counts, not live MongoDB publication claims.

Highlights:
- C-DAC ACTS official website announcement lists 2027 C-CAT registration through 29 December 2026, test on 9–10 January 2027. The query-free official ACTS alias is issuer-controlled; no query-bearing URL accepted.
- Tripura prospectus, diploma engineering, Nagaland historical diploma entrance, Mizoram diploma, Puducherry historical nursing, Kerala PG nursing, and other official professional tests are retained with exact year scope.
- Separate documented academic test families: DGT CITS AICET, CTTC diploma, IIMC regional language journalism, SRFTI/FTII Itanagar shared entrance, FTII Pune, NSD, common rehabilitation institutes CET, NIELIT, Goa University examinations, Army Institute of Law LET and public education-only ACC CEE. Do not count courses, language variants, exam papers, campuses or rounds as extra exam identities.
- Symbiosis AIAT and SSPU SEET/Skill-CAT are independent named official tests with 2027 edition. AIAT schedule is subject to change.
- UGC NET and CSIR UGC NET are included specifically because issuer notices explicitly identify PhD admission eligibility; no recruitment-only test or claimed admission guarantee.
- No inferred future recurrence, opening status, fees, eligibility thresholds or test day for notices without exact dates. Historical notices remain historical even when a currently accessible website hosts them.

Offline source review:
`node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --cohort 10 --offline`

The canonical importer retains its reviewed exact-input validation, read-only default plan, existing-identity skip, deferred unmatched course relationships, digest/private backup/transaction drift gates. No database changes were made for this batch. The source-only catalogue and source-only calendar expose bounded server-paged results and exact publisher notices.
