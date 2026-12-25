# Source-only programme references

The UI uses exactly the three reviewed programme source manifests (39 distinct
institutions, 97 source references) and checks their identity against the NIRF
catalogue. These references are not database course records, admissions
availability, cutoffs, fees, eligibility or seat information. They expose only
the reviewed exact programme title, published level/duration and official
programme/admission source links and retrieval date. For the two reviewed
website migrations (Jamia Hamdard and NIPER Mohali), the exact recorded old or
reviewed new website is accepted; no other alias or domain-only match.

## Precedence

The fallback first requires a published, nondeleted, exact institution name,
city, state, HTTPS website and complete NIRF ID/ranking-source marker. It
requires no active programme relationships and no existing college.courses
links. Only then does a separate read-only, uncached all-status existence query
check CollegeCourse for the exact college ID. An active, inactive, archived,
edited or any other stored relationship suppresses fallback. Errors and
unknown/unavailable reads never mean zero. There are no fake relation IDs,
no attempts to import, mutate, create or infer data; the source section
disappears when any actual relationship exists.

Only the college courses page gains a separate source-links section. Existing
programme cards, evidence and fees are unchanged. Programme recognition
evidence still requires a real stored exact active relationship and is not
joined to these source-only fallback rows.
