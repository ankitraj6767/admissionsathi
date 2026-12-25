# NIRF institution-submitted placement evidence (2025 edition)

Source review: 26 December 2026. The manifest records 11 previously imported institutions and 28 precisely scoped programme-group placement cohorts from institution-submitted India Rankings 2025 reports on the official NIRF website. Every institution has an exact NIRF source ID, category-specific disclosure PDF, original cohort website and ranking-list URL. The 2025 edition primarily reports graduating academic year 2023–24, not the 2025 or current placement season. AIIMS Delhi's latest UG five-year row in this report is 2022–23.

## Meaning of each field

- `graduatingInMinimumTime`: number of students reported graduating within the minimum stipulated time in that programme group and graduating academic year.
- `placed`: students reported placed within that same source row.
- `selectedForHigherStudies`: source's separate count; do not add this to placed, or subtract it from graduates, to derive a recruitment denominator.
- `medianAnnualSalaryInr`: source's median salary among placed graduates, in INR per annum. It is not an average, a highest offer, CTC, a programme-specific guarantee or institution-wide package.
- `placementSharePercent`: calculated as 100 × placed ÷ graduatingInMinimumTime, rounded to two decimals. Show together with the counts and formula as **Placed / on-time graduates**. It is not the proportion of participating students or a generic placement rate. The report does not document an eligible or registered recruitment denominator here.
- `medianStatus`: reported, not applicable when no graduates were placed, or withheld for source discrepancy. Never convert null into zero, or omit the reason. AIIMS UG five-year 2022–23 reports zero students placed and 101 selected for higher studies; the source salary zero is retained as an explicit raw sentinel but the display median is null. JNU UG three-year 2023–24 shows numeric INR 650,000 and conflicting wording (“Six Lakh”); retain the unambiguous counts and omit the salary pending correction. No interpolation or inferred report updates.
- `tableLocator`: programme group heading and graduating academic year. Source URLs link the first page of the complete disclosure; locate the specified table in that document.

## Safe mapping to imported profiles

Use the existing `data/verified/nirf-2025-cohort.json` as the identity authority. Validate the exact source ID, institution name, city/state, official website and category/year-specific NIRF ranking URL. Require a unique published, non-soft-deleted matching College record with the exact NIRF ID and official ranking URL in `dataSourceNote`. Prefer additionally confirming the matching Ranking document with publisher NIRF, category, year 2025 and expected official source URL. No fuzzy institution-name or similarly named campus mapping. If any identity is missing, edited or ambiguous, skip it and report the reason.

The existing `College.placement` flat median, average, highest-package, placement percentage and year fields cannot represent grouped cohorts safely. **Do not populate these fields from this dataset.** Do not set generic verified flags, recruiter names or salaries at course, specialization or branch level. Keep existing editorial placement content untouched. Choose one of two safe integrations:

1. Preferred: add a structured `placement.evidence` array (or separate scoped evidence collection) with exact college reference, source ID/category/edition, programme group, graduation year, original counts, annual median and status, computed share formula, source links and check date. Uniqueness key: (college ID, source ID, category, submission edition, programme group, graduation academic year). Reject changed duplicates or keep a separately reviewed version; never silently overwrite editor-owned content.
2. Interim: if the matching college's complete placement object and summary are blank, populate only `placement.summaryHtml` with the provided escaped, source-linked HTML table helper, after sufficient review. This does not populate numeric institution-wide headline values. Never append to or replace independent existing summary HTML without explicit review. Keep `dataSourceNote` identity provenance intact.

Public detail/compare filters should show cohort academic year, category, programme group, exact counts and the reported annual median/denominator. For comparison, compare only matching source edition, category, programme group, graduation year and salary definition. Avoid “best placement” rankings from dissimilar groups. Use neutral “not verified” elsewhere. Make any comparison UI conscious of the medical higher-study pathway and zero placed does not mean zero future jobs.

## Offline validation

Run `node scripts/validate-nirf-placement-evidence.mjs` after integrating the manifest and existing cohort file. It verifies all IDs, URLs, exact imported metadata, valid source-year/group keys, counts, null handling and derived rate. It has no database or network access. Tests: `node --test scripts/validate-nirf-placement-evidence.test.mjs`. This is a reviewed evidence package and integration policy only, not a database migration or declaration of live publication.

Any future production import must be dry-run default, preview digest reviewed, scoped private BSON backup with hash verification, transactional apply only on explicit authorization, reject drift or duplicate key, and post-apply verification. Do not delete unrelated catalogue/operational records.
