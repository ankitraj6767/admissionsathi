# Official exam identity cohort 12 (reviewed 27 December 2026)

This source-only batch adds **28 distinct verified families, 21 issuer date milestones, 9 candidate canonical course associations and 27 contextual institution/programme references**. Ten 2027 admission editions. Combined twelve cohorts: **452 identities; 691 base milestones (692 including UID supplement); 209 course candidates; 300 contextual institution references; 247 families with exact dates**.

Important national specialist admissions include NEET-MDS, historical NEET-SS 2025, DNB-PDCET 2026 and historical NBEMS FET 2025 admission session. Query-bearing NBEMS notice URLs are excluded under strict existing policy; query-free primary government and counselling releases confirm identities and exact cycles, but unsupported exam dates deliberately omitted. NIPER JEE 2026 provides exact updated application deadline and test day; correction entry with inconsistent issuer year omitted. Historical NFAT 2025 uses revised June 28–29 notice, no current admission route implied. IGRUA's main and clash alternative tests are one educational entrance identity.

Also includes IIT Madras online BS degree foundation-entry qualifier (one identity across programmes, deadlines explicitly application dates), IIT Guwahati online BSc qualifier, separate institute-specific NIFTEM admissions, named postgraduate diploma rehabilitation psychology entrance at IGNOU, professional nursing and pharmacy, management GIM GAAT 2027/Myra MET, major design admission tests, PERA CET and SVUET. Different test components, admission rounds and sports/course variants do not inflate examination family counts.

Offline source review:
`node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --cohort 12 --offline`

The importer preserves default read-only plan, source identity collision detection, exact reviewed-input digest, defer-unmatched relationship rules, private backup and transaction drift guardrails. No production MongoDB writes.
