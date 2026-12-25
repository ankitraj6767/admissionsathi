# Assistant thread ownership

A caller-supplied assistant session ID is not authorization. The server now issues a
fresh random UUID and an HMAC continuation proof using a separate
`admissionsathi-ai-session-v1` domain and the configured private auth secret. The
proof binds the exact UUID to the live authenticated account or the exact guest
tracking scope (the tracking ID itself is not a secret). It expires after 24 hours
unless refreshed by a valid continuation. Secret rotation, actor change,
legacy/missing/expired/invalid proof starts a new thread. Client-submitted history is
discarded on a new thread and the UI clears previous displayed messages with a
notice. Proof is held only in the browser's live hook and streamed in a no-store
response; never in analytics, transcript rows, links, provider inputs, or logs.

New consented rows explicitly carry ownershipVersion 1. Mongo updates match exact
sessionId, ownershipVersion, consentGiven:true and account/guest ownership. Identity
is insert-only, while appended messages and provider/model are the only mutable
fields. Concurrent first writes use the existing unique sessionId index; a duplicate
key race retries once with the same exact scope and no upsert. A foreign, legacy,
non-consented or mismatched row cannot be modified. No migrations or historical
ownership inference, and no AI transcript is included in account export.
Unused unscoped read and handoff methods were removed. Internal admin reporting is
unchanged. The route stores completed answers only and only if explicit consent was
given; toggling off consent stops new writes and does not retroactively delete past
records. No external push/notification/handoff is added.

Provider and persistence diagnostics omit raw error messages/response bodies because
they can echo prompts, transcripts and credential material. Numeric HTTP status
is permitted in provider failures. Focused tests cover cryptographic delegation,
actor transitions, expiry, old IDs, route history reset, proof exclusion, UI restart,
and exact duplicate-key retry; the separate Mongo integration fixture verifies
concurrent unique-index upserts and foreign/legacy-row immutability. Existing
sessionId unique index must be deployed; this package makes no live DB writes.
