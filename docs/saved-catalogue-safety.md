# Saved catalogue and local shortlist safety

Account saves now resolve exact type/ObjectId and the current published public
catalogue identity, including the catalogue's existing demo-resource/college
exclusions and soft-delete visibility. A newly saved row uses the real
catalogue name and slug, not a caller-supplied label or route. A mismatched,
draft, archived, hidden or unavailable identity cannot be newly saved.
A saved comparison must belong to the live account's actual comparison row;
its actionable link is derived only from currently published public college
slugs, not a legacy share ID, private token, title or anonymous identity.
The bounded comparison-history reader has a positive owner-only projection.

Existing account-owned saved rows are never deleted or rewritten on read;
currently available items display the current canonical name/link and
unavailable items retain their bounded private historical label without a link.
Transient catalogue lookup failures are explicitly unconfirmed. Private
readiness notes and old stored metadata are preserved and not passed to a public
link, URL or analytics. A partially available saved comparison warns that some
college choices no longer match the current catalogue. Unknown legacy entity
types are grouped safely rather than interpreted as arbitrary paths.

The public save action accepts an explicit desired state. Older callers without
one ensure saved (not toggle-off an unexpectedly existing row). The college
card first ensures saved and then offers explicit removal, with entity-keyed
state and safe retry. A repeat save uses insert-only set-on-insert under the
owner/type/id unique index and never overwrites the prior private note.
Concurrent identical requests handle duplicate-key races without extra writes.
Owner removal is exact by saved row ID or known entity type/ID; a foreign or
missing row returns the same unavailable result, not a false removal receipt.
Old, unpublished saved records remain removable by their owner. The existing
explicit closure purge is still owner-scoped, now adjusts college counters only
after an actual row removal. Counter changes occur only after confirmed row
mutations, clamp nonnegative, and do not change catalogue content timestamps;
they remain best-effort denormalized metrics across separate collections.
Account mutations are rate-limited with a hashed live account identifier.
No migrations, automatic shortlist deletion on browsing, or new account-linking
workflow are introduced.

Comparison trays and personal planners remain browser-local, separate from the
account's saved records. Exact selected slugs, private notes, user/browser/
session identifiers are omitted from existing compare/save analytics events;
only aggregate closed usage/count fields remain, including for stale clients.
If comparison storage is malformed or blocked, new choices are kept volatile
and the unreadable data is not silently overwritten or volatile edits replaced
by another tab; the interface communicates session-only storage. Planner
catalogue import remains an explicit no-cookie/no-referrer lookup of public
identifiers, with minimal published canonical course identity projection. No
private names/dates/checklists are uploaded. Existing direct public compare
links and local planner calendar/export workflows remain available.

Only synthetic unit tests and fixture updates are provided. Real-Mongo
integration tests cover the unique index, concurrent desired-state transitions,
archived identity retention and counter floor; no production database or
external communication is exercised.
