# Official public institution identities, fourth rank-neutral cohort

Reviewed 26 Dec 2026: 15 new Government source identities not present in the five historical NIRF cohorts, prior 52 government or 19 UGC private/deemed rows. Seven named AIIMS entries reflect MoHFW PMSSY establishment/progress listings and institution-issued campus sources. Five National Institutes of Design use DPIIT organisation/administrative sources and their independent issuer campus pages. Three central universities use the Ministry of Education Citizen Charter and university-issued locations.

- AIIMS Bathinda, Gorakhpur, Raebareli, Bibinagar, Kalyani, Nagpur, Rajkot (Khandheri village).
- NID Ahmedabad (Paldi main campus), Andhra Pradesh (Sakhamuru), Assam (Jorhat), Haryana (Kurukshetra), Madhya Pradesh (Acharpura, Bhopal).
- English and Foreign Languages University (main Hyderabad campus), Maulana Azad National Urdu University (Hyderabad Gachibowli), Central University of Kerala (Periye, not the separate law/capital-centre campuses).

No NIRF rank or score, ranking edition claim, accreditation, approval, placements, fees, course relations, admissions status or eligibility inferred. Medical maps only the existing active medical category; Design identity does not create or infer a programme category. Existing state/city and records protected, current/legacy domain and exact alias conflicts across all reviewed cohorts, name/rank conflicts, deterministic IDs and digest-bound frozen-snapshot preview. The inherited importer apply path requires explicit digest, external reviewed backup, transaction and post-commit verification. No database used in validation.

Offline validation:
```
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-4.json --validate-only
node --test scripts/import-verified-institution-identities*.test.mjs scripts/import-verified-nongovernment-institution-identities.test.mjs
```

After all static manifests, repository coverage is 270 identities (184 historical NIRF source rows; 67 government rank-neutral identity rows; 19 private/deemed UGC identity rows). This is not a live database count. The explicit connected preview, only when authorized database access is restored, still reconciles exact current identity, categories, geography and conflicts.

Additional cross-checks: the consolidated National Institutes of Design Act schedule names each of the five incorporated institutes independently (https://www.indiacode.nic.in/bitstream/123456789/2132/1/A2014-18.pdf#page=16); DPIIT's newer annual report separately describes the four new autonomous institutes under the Ministry (https://www.dpiit.gov.in/static/uploads/2026/03/863a5fef349d79a1bba316c4b51eaacb.pdf#page=242). Ahmedabad's own Gandhinagar and Bengaluru campuses are deliberately not represented as separate statutory institutes. AIIMS Rajkot's institution-issued permanent campus notice spells the village Khandheri (https://recruite.aiimsrajkot.edu.in/upload/Revised%20Group%20A%20NF%20Recruitment%20notification%20advertisement.pdf#page=11), while current official contact spells it Khanderi and gives Para Pipaliya, Rajkot. The profile uses the explicit permanent-campus spelling, not Rajkot city centre.
