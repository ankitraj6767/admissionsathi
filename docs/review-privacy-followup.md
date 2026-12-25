# Public review identity and privacy follow-up

Public review creation retains authenticated and guest paths, required consent,
exact current published college ID/slug validation, pending moderation, and
no inference of student/enrolment verification. There is no public edit/delete
or approval action. The dedicated admin moderation lease, compare-and-set,
rating recompute and audit are unchanged.

Previously the duplicate lease and query shared a supplied email between
guests and signed-in accounts. A guest could claim a known email and infer
or block a signed review; a signed actor could enter somebody else's email.
Now signed submissions require the live account's email and use only the exact
account identity/lease and account rate bucket. Guests use a separate normalized
email HMAC namespace and query guest rows only. The guest email remains a
self-reported contact, not mailbox verification. Existing guest records still
enforce the 30-day window; existing account leases and rows retain the same
account scope. A fresh guest namespace prevents old shared-account email
leases from blocking newly isolated guest scope. No data is migrated or deleted.
A guest and an account may each submit an eligible review; both remain
unverified and subject to moderation. The IP, guest email and signed account
rate limits remain bounded (three/hour for contact or account, twelve/hour for
device). Guest creation, duplicate/in-progress guard rejection and honeypot
share one truthful processed-if-eligible receipt, with no actual review ID or
claim of new publication. Only the actual signed owner gets an explicit
account duplicate response. New reviews are never automatically published.

Every public review uses a positive scalar projection and the current
published college identity, including per-college list and preview. The Mongo
rating predicate now rejects arrays that can satisfy a query's ordinary numeric
type matcher but break aggregation. Legacy named fields require explicit
isAnonymous:false; missing/malformed anonymity is treated as anonymous.
Public text and cohort values are typed, length-bounded and redact recognized
contact URLs, phone/email patterns and labeled personal IDs. Invalid subratings
remain unknown (null), not a claimed score; the public overall query excludes
invalid ratings. Invalid dates are not invented. Historical verification labels,
private identifiers and anonymous name/course/year do not become public fields.
Course and passing year are clearly self-reported; no catalogue association
or verification is inferred from a reviewer's typed course label. Recognizable
PII screening is not a guarantee that arbitrary free text has no identifying
details, so human review remains required.

Tests exercise the exact guest/account scopes, non-enumerating guest receipt,
account identity/limit, published identity, scalar aggregation predicate,
legacy malformed public projection, contact screening and existing moderation
CAS/UI regressions. Real Mongo fixtures for concurrent scope isolation and
malformed numeric arrays are staged, not run against live data.
