# Official exam identity cohort 13 (reviewed 27 December 2026)

This source-only batch adds **25 distinct verified admission exam families, 25 issuer date milestones, 12 candidate canonical course relationships and 22 contextual institution references**. Sixteen have explicit 2027 admission edition scope. Combined thirteen cohorts: **477 exam identities, 716 base notices (717 with UID edition supplement), 259 dated exam families, 221 candidate course links and 322 institution/programme references**.

Eight separately documented IIM admission exam families for executive management, research and online BBA: IIMB Test (one family across PGPEM and PhD, Jan31 2027 second test), IIMK EMAT (Kochi application deadline Jan31; exam date pending), IIM Lucknow PGPWE entrance (application deadline Dec31; exam month only), IIM Sambalpur IIMSAT, IIM Amritsar RAT, IIM Rohtak DPM RAT (tentative Apr16), IIM Tiruchirappalli Aptitude Test, IIM Jammu eBBA. No double count with CAT/IPMAT, nor with multiple rounds.

Additional named undergraduate and university entrances include ADEPT, RSAT, V-SAT, DSAT, SU-SAT, AUSAT, KALSEE, DBUU CET, and documented MATS admission exam. Meghalaya GNM/ANM CEE is separate from UG B.Sc Nursing CEE. Company Secretary Executive Entrance Test (ICSI) qualifies entry to its study programme; not professional exit or employment test. College Board SAT included as international higher education admissions assessment with exact 2027 day-only schedule, no fabricated local/IST time. Official research entrance notices include BIT Mesra spring 2027, MRSPTU Jan–June 2027, MGM doctoral PET 2026, Nagaland University Education winter 2026, and Sharda January 2027.

APJEE 2026 diploma examination was suspended by official state notice; NSEE was replaced by CUET/NEET criteria on official state notices. These inactive pathways deliberately excluded, not assumed recurring. Date-only and tentative notices retain precise scope, and no candidate-level information, admission probability, guaranteed admission, or unverified fees inserted.

Offline source review:
`node --import tsx --conditions=react-server scripts/import-verified-exam-identities.mjs --cohort 13 --offline`

The existing transactional importer preserves exact reviewed source validation, read-only dry-run default, identity collision skip, deferred unmatched course associations, private backup and reviewed digest guards. No production MongoDB changes.
