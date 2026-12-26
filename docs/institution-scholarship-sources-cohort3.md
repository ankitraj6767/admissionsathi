# Institution financial assistance reference sources — cohort 3

Reviewed on 27 December 2026. Thirty-four additional distinct institutional
identity candidates from the reviewed ranked NIRF catalogue, not a count of
published DB scholarship awards. Each source URL is on the matching
institution's official domain or subdomain: 26 directly reviewed official
pages, 7 official PDF notices/handbooks, and 1 indexed official page
(IIM Bangalore PGP aid policy, whose automated direct retrieval returned
403; this limitation is expressly stated in the row). IIM Lucknow's
MBA-ABM official page was additionally confirmed by direct HTML retrieval.
The NUJS and IIT Ropar PDFs were also obtained directly.

This is separate from the existing scholarship catalogue and fee evidence,
and from the first 88 institutional source IDs. No amounts, individual
eligibility determination, open application claim, award, current waiver
schedule, or personal award lists are imported. Calendar/notice dates are
source-specific and explicitly described, not inferred from a URL. The
IISc UG fellowship source prints 31 December 2026 as a deadline;
ANDC's 14 October 2026 notice prints 30 October 2026, and the NUJS 24
September 2026 notice prints 30 November 2026. The latter dates had passed
at review; no current availability is claimed. IIT Jodhpur's MSc page
specifies external support possibilities and no institute scholarship/
assistantship for those stated programmes; do not generalize that policy
to other programmes. IIT Bhubaneswar's Brotherhood Fund has distinct
repayable and non-repayable support rules, not a guaranteed scholarship.
BHU's 2025–26 international admissions booklet and the historical
PSGCAS/IIT Ropar records preserve their explicit source cycles.

Integrate the standalone AdditionalInstitutionScholarshipSources component
on the canonical Scholarships tab, with
rows=getInstitutionScholarshipSourcesCohort3(college). It displays nothing
if the exact published, non-deleted, non-demo identity, city/state, source
note and website do not match. The existing scholarship cohorts are
disjoint. The new component explicitly prints its own reviewed date instead
of relabelling older source cohorts. Two exact public query URLs are allowed
for Panjab University and IIT Patna's official information routes; arbitrary
query and capability URLs are rejected. No live DB change, external
request, student-specific result, or fee modification is introduced.

Offline validation:

    node scripts/validate-institution-scholarship-sources-cohort3.mjs
    npx vitest run tests/unit/lib/institution-scholarship-sources-cohort3.test.ts
