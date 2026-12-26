# JoSAA 2026 exact Bachelor of Technology programme references

Reviewed on 2026-12-27 IST. Official directory:
https://josaa.admissions.nic.in/applicant/seatmatrix/instituteview.aspx
This lists 138 institutes in 2026–27; direct per-institution links use the `applicant/seatmatrix/InstProfile.aspx?instcd=...` path. Do **not** use the old `seatinfo/root` path (2021).

The reviewed crosswalk selects 66 issuer directory candidates whose institution/campus name, official website and directory location match a unique prior canonical NIRF/government identity. Exact source-linked name/city/state/ownership/website fields are retained as catalogue identity, not silently substituted with JoSAA's wording. Off-campus BIT Patna and Deoghar are explicitly excluded, even though the directory links to the same parent domain. Two candidates (450/460) returned generic HTML without exact current profile header/identity and are rejected. 64 validated profiles remain.

For each profile:
- Require current official header `Joint Seat Allocation Authority 2026`, exact institution heading and exact institute code for every programme row.
- Deduplicate exact programme code/title across quota/seat/gender rows. Reject contradictory programme codes.
- Select only the exact issuer title suffix ` (4 Years, Bachelor of Technology)`; this excludes B.E., dual/combined degrees and other durations/awards. Preserve each original programme title and code, never classify via a fuzzy title.
- 554 distinct institution-programme codes across 64 profiles; 131 other distinct codes excluded. The source manifest contains direct institution URL and SHA-256 of downloaded HTML, source review date, 2026 academic cycle, and original issuer institute heading.
- The 2026 official JoSAA qualifying examinations page lists JEE Advanced and JEE Main B.E./B.Tech.; respective IIT and NIT+ route statements are scoped to this historical cycle.

No fee, seat count, current open/closed status, admissions chance, placement, rating, or future programme availability is inferred; do not claim 554 unique generic course types.

`getVerifiedBTechMembershipCandidates()` returns a bounded immutable candidate list for exact published canonical matches (name, cityName, stateName, contact.website, ownership, reviewed source note marker, status published, isDeleted false). Union with active canonical B.Tech family relation matches while respecting explicit inactive stored relations and normal filters. Do not display the static candidate count as actual live matches. A candidate without exact canonical catalogue profile is not displayed. The source-backed lane is **historical 2026–27 issuer evidence**, not a synthetic active CollegeCourse record.

`matchJoSaaBTechProgrammes` and `JoSaaBTechProgrammeEvidence` expose selected programme references on matching profiles, without extra database reads. Use view courses/admissions, not fee inference. No live database writes.
