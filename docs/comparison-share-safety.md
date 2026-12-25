# Public comparison shares

The existing visible Share button still copies a direct link containing only
selected public college slugs. It performs no database write, includes no account
or personal worksheet information, and is intentionally not an expiring or
revocable private link. Users should share it only with people they intend to
see their shortlist. Current print, CSV and PDF exports remain available.

The saved short-share action now creates only new records, using 256-bit random
read capabilities. The database retains a domain-separated SHA-256 hash in the
existing unique shareId field, not the presented read token. New records expire
after 30 days. The public lookup is exact, bounded and rate-limited: its database
projection is only collegeSlugs, with no record ID, title, owner, anonymous ID,
stored credential or source/notes record. The service additionally checks current
published college identities. Missing, invalid, expired, revoked and throttled
links are unavailable; unavailable selections are never inferred. The comparison
page remains noindex and suppresses referrers for short-share requests; PDFs
have private/no-store and no-referrer headers and rebuild public metrics from
selected slugs. Error logs omit raw token and database message text.

New account shares can be revoked only by the current exact account owner; guest
shares may be revoked with the separate one-time revocation proof returned at
creation. That private proof is independently generated and hashed, never
included in a public link, and the public read token cannot authorize revocation.
Account actors may not use guest proofs. A revoke stops future short-link
lookups, not direct public-slug links or previously downloaded files. New guest
shares store no anonymous telemetry ID or supplied free-form title; explicitly
submitted account-owned titles remain private. Existing legacy short links are
read-compatible with the old grammar, positive projection and rate limit, and
receive no new expiration, ownership claim, migration, or revoke capability.
Their original records are retained. New expiry/revocation metadata does not
require an index beyond the existing unique shareId index. No TTL deletion,
automatic migration, email, provider sends or live data mutation is introduced.

Focused tests cover token entropy, hashes, exact scope, insertion collisions,
rate limits, positive projection, publication checks, revocation boundaries,
legacy behavior, and PDF/share privacy. A separate integration fixture covers
the real unique index, expired/foreign/legacy rows and guest revocation, without
requiring production data.
