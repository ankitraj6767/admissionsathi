# NIRF 2025 institutional detail evidence: second expansion

Retrieved 27 December 2026. Publisher: Ministry of Education, Government
of India, National Institutional Ranking Framework. Each row names the
exact NIRF PDF source URL, institution source ID, ranking-source URL,
canonical name, location and official website previously reviewed in the
ranked identity manifests. The PDFs carry the 2025 submitted-data header.
This is a historical **institution-submitted** disclosure, not an
independent audit, current placement season, student-specific scholarship
entitlement, recognition assertion or live admission status.

## Coverage of this source-only expansion

| Evidence | Exact records |
|---|---:|
| New ranked identities with historical placement evidence | 64 |
| Programme-duration graduating AY 2023–24 placement cohorts | 121 |
| Annual medians where source numeral and written amount agree | 113 |
| Annual medians withheld for conflicting/ambiguous written amounts | 7 |
| Non-applicable annual median with explicitly zero placed | 1 |
| Institutions with strength and full tuition reimbursement evidence | 60 |
| Exact strength / reimbursement programme-group rows | 134 |
| Institutions with complete PCS Facilities questionnaire evidence | 50 |
| Explicit facilities questionnaire answers | 150 |
| Faculty member records entered | 50 |

The cohort is disjoint from previously reviewed placement cohorts 1–5 and
the preceding strength/accessibility evidence. These are source-backed
fallbacks for exact, published, non-deleted identity matches, not new
canonical profiles. All existing admin-published placement content,
including explicitly zero entries, takes precedence. No pricing, review,
admission, current intake, media, enrolment or college-wide placement claim
was inferred and no database write is required.

## Conservative review

The previously unfilled canonical NIRF ranking source identities were
searched independently by issuer domain, exact NIRF ID and 2025 submitted
data. 72 official PDF search results were opened; only 64 were eligible
for the final cohort. Six returned URLs reflected different category paths
(Overall rather than University, or State Public University), and two printed
institution names differed from the existing verified canonical ranking
labels (Lohia/Lohiya and University/Universtiy), so they are excluded pending
a separately reviewed crosswalk and exact category evidence. This patch
does not use competitor summaries, rankings derived from blogs, or
institution-website mirrors with salary period unspecified.

The placement extract follows only the exact printed UG, PG or integrated
programme-duration table, row with **graduating** AY 2023–24, minimum-time
graduates, placed graduates and higher studies. The source must explicitly
say annual median; a combined or ambiguous transformed PDF-viewer row,
missing year, zero denominator or inconsistent counts is omitted. The one
positive graduating denominator with zero placed is shown as not applicable
for salary. For a numerical/amount-in-words disagreement, both counts remain
source-linked and the salary is withheld rather than guessed.

Examples of source discrepancies: CUSB UG5 680000 vs 710000; NLIU PG2
850000 vs 840000; MNLU Nagpur PG1 60000 vs 600000; CCS Haryana Agricultural
University UG6 330000 vs 3300000; HPNLU UG5 100000 vs 1000000. KAU PG2 and
AMU PG3 written amounts were ambiguous. None is presented as a salary.

The strength table does not provide a separate academic-year label. The
UI uses the submission edition and either the explicit all-programmes
scope or the narrower group as printed. Counts are accepted only after
checking male/female and location subtotals, bounded funding categories,
and table structure. Funding-source counts remain separate; no participation
rate, union of beneficiaries, amount, current award, eligibility or scholarship
availability is derived.

Accessibility answers are retained, including historical limitations. For
example NIPER Mohali reports lifts/ramps in more than 60% and specially
designed toilets in less than 40% of buildings; Alagappa Government Arts
College reports no provision for the combined walking-aids/inter-building
transport question and toilets in less than 40% of buildings. BCKV reports
specially designed toilets “Not available” in this submission. Faculty
records entered are not a current workforce count. No blanket accessibility
badge, hostel/lab guarantee, current statement or student-specific
arrangement is inferred.

## Integration

Add the three pinned manifests, exact source resolver unions, standalone
validator and tests. Existing source evidence panels automatically receive
the new data only when all source identity checks match; no route
generation, browser registry payload, network call or database changes are
introduced. Run:
```sh
node scripts/validate-nirf-detail-evidence-cohort6.mjs
node --test scripts/validate-nirf-detail-evidence-cohort6.test.mjs
npx vitest run tests/unit/lib/nirf-detail-evidence-cohort6.test.ts
```
