# NIRF placement evidence cohort 2: 11 further institutions

Reviewed 26 December 2026. This supplemental manifest contains 24 latest
available non-empty programme-group graduation rows from official
institution-submitted India Rankings 2025 disclosure PDFs (all links under
the Ministry of Education's NIRF PDF archive). It is separate from the 11
institutions / 28 rows in the first manifest. No copied visualisations, inferred
programme outcomes, current-season projections or institute-wide metrics.

| Exact source ID | Category | Groups / graduation AY |
| --- | --- | --- |
| IR-E-U-0573 | Engineering | UG 4, UG 5, PG 2 / 2023–24 |
| IR-E-U-0053 | Engineering | UG 4, PG 2 / 2023–24 |
| IR-E-U-0273 | Engineering | UG 4, PG 2 / 2023–24 |
| IR-M-S-8959 | Management | PG 2 / 2023–24 |
| IR-M-S-8931 | Management | PG 2 / 2023–24 |
| IR-D-C-45654 | Medical | UG 5 / 2022–23, PG 2 and PG 3 / 2023–24 |
| IR-D-U-0368 | Medical | UG 5 / 2022–23, PG 2 and PG 3 / 2023–24 |
| IR-O-U-0220 | University | UG 4, PG 2, PG 3 / 2023–24 |
| IR-L-U-0238 | Law | UG 5, PG 1 / 2023–24 |
| IR-P-U-0391 | Pharmacy | UG 4, PG 2 / 2023–24 |
| IR-N-C-28507 | Dental | UG 5, PG 3 / 2023–24 |

Each row's table locator identifies the exact section and graduation academic
year. IIT Kharagpur's 2025 disclosure page 1 supplies identity and UG 4-year
table; its page 2 supplies the later UG 5 and PG 2 tables. The two medical
UG 5-year tables end at graduation AY 2022–23; no 2023–24 row was inferred.
Christian Medical College's PG 2-year reported cohort has only one on-time and
one placed graduate; IISc UG 4-year has one placed from 96 on-time graduates
and 95 selected for higher studies. These cases include explanatory notes.
JIPMER's latest PG 2-year median is consistent in numeric and words; the
older 2022–23 row prints inconsistent salary words/numeric and is not included.
NLSIU's PG 3-year programme has all-zero rows in the source: no graduating
cohort is represented, rather than displaying fake zero salary. BITS-Pilani
evidence is explicitly Pharmacy-category, not engineering or institution-wide.

The denominator is on-time graduates, never recruitment participants.
All medians refer solely to placed graduates and annual INR. Any existing
admin-recorded placement number, narrative or recruiter list continues to take
precedence; no DB update or import is required. The fallback still requires
an exact published name, official website, city/state and NIRF source marker.
Law / Pharmacy / Dental category IDs are explicitly recognised by the offline
validator, which still requires exact category, ID prefix, archive/ranking URL
and imported identity. Supplemental validation checks all four official catalog
cohorts and rejects overlap with original placement identity.

Offline checks:

```
node scripts/validate-nirf-placement-evidence-cohort2.mjs
node --test scripts/validate-nirf-placement-evidence.test.mjs scripts/validate-nirf-placement-evidence-cohort2.test.mjs
npm run test:unit -- tests/unit/lib/nirf-placement-evidence-cohort2.test.ts
```

No live database access, writes, or deployment performed by the dataset worker.
