# NIRF 2025 placement and higher studies evidence — cohort 5

Reviewed **27 December 2026, India time**. The input is 57 **official 2025 National Institutional Ranking Framework, Ministry of Education** public institutional submissions, each identified by its exact printed institution ID and 2025 submission-edition heading. The exact institution names, city/state, official website and category-ranking source are matched to the already reviewed NIRF 2025 institutional catalogue. See `data/verified/nirf-2025-placement-evidence-cohort5.json` for every official PDF URL and its exact programme-group/year table locator. No third-party placement aggregator material or current admission claim is used.

For example, the [IIT Roorkee NIRF 2025 submission](https://www.nirfindia.org/nirfpdfcdn/2025/pdf/Engineering/IR-E-U-0560.pdf#page=1) reports 1,102 UG four-year on-time graduates in 2023–24, 769 placed, 333 selected for higher studies, and an annual median salary of ₹17,00,000 for those placed. The source does not establish current 2026–27 campus placement promises or every branch's outcome.

## Exact coverage

- 57 additional source institutions, **131** source programme-duration-group outcomes for the graduating academic year **2023–24**.
- Every displayed row uses the explicit same-row on-time-graduating count, placed count, higher studies count and 2023–24 graduating (not intake) year. All 131 selected source rows label median salary per annum; 126 amounts have a readable matching numerical and written amount (or a valid unambiguous numerical amount); five discrepant or unclear written amounts are **withheld**. Numerical discrepancy notes are retained, never presented as a verified annual median.
- These placements refer to the programme-duration group in the named NIRF category disclosure. No relation to an individual course, branch, salary package, placement office, recruiting company, internship, fees, admissions cycle, ranking or present-day vacancy is inferred. Calculated share means placed/on-time graduates in that same row, not recruitment participation or an institution-wide placement rate.
- 13 other programme groups are omitted because the available source text was ambiguous, lacked a complete year row/heading or had no on-time graduates (zero denominator). They are not manufactured as zero employment outcomes. Among omitted groups: NIMHANS UG 5 years and PG 2 years; Jamia UG 4 years; NALSAR PG 2 years (zero); IVRI/IARI UG 4 years (zero); IIT Hyderabad PG 2 years; IIT ISM UG 5 years; IIT Gandhinagar UG 5 years (zero); IIT Mandi UG 5 years; Chandigarh University UG 5 years (zero); IIT Jodhpur PG 3 years (zero); IIT Bhubaneswar UG 5 years. The public PDF may contain additional exact facts and should be consulted directly.
- Median discrepancy/ambiguity: NIMHANS PG 3 years; Panjab University UG 4 years; Punjab Agricultural University PG 2 years; IIT Ropar UG 4 years; NIT Jalandhar UG 4 years. Values are not corrected from secondary sources. The full PDF is linked for independent checking.

The source HTML/PDF download was blocked for direct network requests; indexed copies of the official NIRF PDF were opened through web search's primary-source viewer, including the source identity/header and original numeric table cells. No complete source document or other unrelated content is copied into the application. Only exact historical numeric facts, source labels and provenance are retained. A future 2026 or other edition is separately scoped and must not retroactively update this 2025 evidence.

## Publication and verification

This is **source-only profile fallback evidence**, not a database import. The existing exact identity resolver must find one published, not-deleted matching name, city, state, normalized ordinary HTTPS official website and exact NIRF source ID + ranking source marker. A profile with stored placement metrics/summary/recruiters remains unchanged and takes precedence. No fuzzy match, broad verified badge or mutation of scalar college placement fields. The placement tab, overview and comparison consume the existing cohort-based evidence display; the 2026-12-27 review date applies only to these new source rows, and pre-existing cohorts retain their actual earlier review date.

Offline validation:

    node scripts/validate-nirf-placement-evidence-cohort5.mjs
    node --test scripts/validate-nirf-placement-evidence-cohort5.test.mjs
    npx vitest run tests/unit/lib/nirf-placement-evidence-cohort5.test.ts

The validator pins the exact reviewed manifest digest and verifies catalogue identity matching, one row per source/programme group, explicit graduation year, same-row arithmetic, supported salary state and official source URL. These checks do not assert any DB row exists. Verify published identity coverage against the live snapshot separately. No database writes, new profile publication or release is performed by this package.
