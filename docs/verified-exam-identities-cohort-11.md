# Official exam identity cohort 11 (reviewed 27 December 2026)

This source-only batch adds **31 distinct exam families**, **50 dated issuer milestones**, **3 candidate canonical course relationships**, and **29 institution/programme references**. Five documented 2027 admission editions. Combined eleven cohorts: **424 identities, 670 base notices (671 with UID supplement), 200 candidate canonical course links, 273 contextual institution references, 236 families with a dated notice**. These are source catalogue counts, not production canonical database claims.

High-priority management exams: MICA MICAT 2027 (two sessions of one exam, MICAT II closes 30 January and exam 12 February), XIM XGMT 2027 (MBA-BM application deadline 31 December, exam 17 January), IBSAT December 2026 (one family, final weekend 26–27 December), and XLRI XSET for 2027 doctoral admissions, distinct from XAT.

Also adds state nursing tests (MP historical post-basic/MSc common selection and separately named ANM test), university-specific admissions at GNDU, Punjabi University Patiala, Kurukshetra, Xavier Patna, Central University of Jammu, CCS HAU, and other institutions, specialty sports/arts/veterinary admissions (NSUEE, USSU-ET, DU music practical, VUVET), and separately documented doctoral admission tests across public and private universities. Grouped programmes and sports are not inflated into separate identity rows.

Exact issuer schedule dates only; tentative schedules retain that status, earlier editions do not imply current availability, and revised/undated notices do not generate guessed future dates. The issuer's CRU prospectus identifies Children's Research University, not Central University of Gujarat. No candidate data or score-to-rank estimates imported.

Offline validation:
`node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --cohort 11 --offline`

Read-only validator, existing identity skip, deferred unmatched course links, private backup, reviewed-plan digest and transaction drift constraints unchanged. No live DB write for this batch.
