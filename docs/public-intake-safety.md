# Public intake and guest receipt safety

Public enquiry, counselling booking, contact and loan-enquiry actions remain
available without an account and require their existing explicit consent. Rate
limits use independent per-IP, normalized contact and (where authenticated)
account buckets. Phone variants share a bucket; contact and account identifiers
are HMAC-derived under the configured private auth secret, not raw Redis keys.
Only reserved admin/manual, legacy newsletter and independently authorized
predictor sources are refused by the generic enquiry action. The existing review
rate/duplicate/moderation guards are preserved; its honeypot now parses long
enough to reach the existing no-write action and errors omit raw form text.

New lead and booking retry identifiers are HMAC-derived in separate actual
intake-purpose namespaces, never accepted as raw stored identifiers. The
independently bound predictor key is unchanged for its existing CAS. Exact
owner/contact/source/session checks protect replay; existing valid raw retry
keys remain read-compatible after those same checks and never overwrite a row.
A new insert uses the existing unique indexes. AS/BK+YYMM+five digit receipt
format is retained, with cryptographic random suffixes instead of a count race.
A duplicate write first re-reads the exact retry binding, then tries a new
reference with the same key, bounded at six attempts; no duplicate activity,
notification or counter updates are performed for a winning replay. The manual
admin lead creation path uses the actual persisted reference after the same
bounded unique-reference retry. Monthly five-digit capacity remains finite; no
new sequence database or migration is assumed.

The published entity-interest lookups exclude draft/deleted catalogue records,
and valid course slugs no longer trigger an invalid ObjectId cast. Invalid
location IDs never become assignment hints. Raw reference lookup methods were
removed because a receipt is not authentication. Guest responses retain the
receipt, recorded status/time and counsellor preference as appropriate, but
never return the private meeting URL from a retry; the authenticated exact owner
may receive an eligible recorded HTTPS meeting link. A guest may seek help via
the official contact page and provide their original contact details/reference;
no automatic guest-to-account linking is promised. References are copied only
through an explicit local clipboard action, with selectable fallback; no
browser-storage or URL persistence is added.

First-party intake tracking is aggregate-only: event name and a closed source or
booking-type value. New UI does not transmit receipt numbers to analytics, and
old-client/direct API properties are redacted before persistence. Configured
analytics adapters receive only the same bounded event properties, not raw
contact/receipt data. New CRM attribution retains bounded campaign/click
identifiers, referring origin and coarse public landing section only; arbitrary
visitor search terms, reference query strings and private paths are omitted.
Legacy browser attribution is sanitized on read even if storage was malformed.
Public form/queue errors and analytics logs do not echo raw validation or
database payload text. Receipt/callback wording does not guarantee a contact
response or a booked appointment. Existing queued communication delivery policy,
provider configuration, staff workflow and account closure are otherwise
unchanged.

Unit tests use synthetic fixtures, mocked database boundaries and browser
clipboard/transport. Existing real-Mongo integration fixtures are updated for
the new hash/format contract; no production data or actual messages are used.
