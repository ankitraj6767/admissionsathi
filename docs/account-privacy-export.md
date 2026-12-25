# Private account export

The authenticated Profile action downloads a local JSON snapshot, not a public share
link. Section rows are read strictly by the current active account's ObjectId; a
contact match, guest session, comparison share ID or anonymous ID is never ownership.
The account is checked again after the reads. Database failures cannot masquerade as an
empty account or a successful export. The action is rate limited and audits only
record counts, not export contents.

The newest-first limits are 500 saved items, 150 enquiries, 150 counselling bookings,
40 predictor runs (25 stored result rows each), 150 loan calculations, 60 reviews,
100 comparisons and 150 sent in-app notification metadata rows. Profile catalogue
references are limited to 50 each. A record plus one check and per-section byte
limits disclose partial snapshots. The JSON response is capped at 2 MB. Export
contains recorded account contact details, profile, preferences, consent, explicitly
submitted notes/review text, saved college readiness notes and historical estimates.
Recognizable credential links/bearer values are redacted. No raw reset, verification,
predictor proof, share token, staff private note, meeting URL, recipient payload,
unrelated account, anonymous history, or internal record identifier is exported. Public
catalogue references are retained. AI transcripts are excluded because historical
ownership was not reliably verified. Independent newsletter records, browser-local
tools, guest records and operational/audit/security logs are excluded. Existing
account-closure safeguards remain unchanged; requesting an export does not delete or
send account data elsewhere.

Unit tests check the allowlist, sentinel redaction, limits, explicit empty data,
authorization, action failure and audit metadata; an isolated Mongo integration
fixture covers actual owner rows and foreign/guest records. No live DB is needed.
