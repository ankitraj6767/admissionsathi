# Exact legacy public settings cleanup

This dry-run-first migration matches specific historical public seed fingerprints recorded in commit a6c389d (site/defaults, settings schema, homepage drafts, navigation fallback). It does not scan other data collections, inspect secrets, delete records, change internal route URLs or overwrite arbitrary admin content.

Scope:
- Public non-secret SiteSetting keys only: exact known demo phone/address, generic social/app/WhatsApp root links, decorative sample QR, unsupported utility/footer and legal source marketing claims. Actual customized destinations, configured email, support hours, preferences, feature flags, and CMS definitions remain.
- Published homepage config: exact original unsourced hero/platform stat objects and loan highlights are removed individually, while source-attributed objects, even with the same label/value, remain. Exact unsupported review/counsellor/source wording becomes neutral copy. Other config, CTA URLs, settings, unpublished drafts and administrator changes remain untouched.
- Utility navigation: deactivate only exact legacy Android/iOS generic storefront rows with the original label, URL, icon, order, visibility and flags. Preserve the underlying records and their URLs. Never remove any actual app-specific URL or internal route.

Review scoped key/field/action details in a dry run (no writes):

    node scripts/cleanup-exact-demo-settings.mjs --database=YOUR_DB

Use a temporary authorized MONGODB_URI in the process environment, not in the command or repository. If reviewed, use the exact digest returned by dry-run and a fresh, private backup directory outside the checkout:

    node scripts/cleanup-exact-demo-settings.mjs --database=YOUR_DB --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir="C:\secure-backups\public-settings-unique"

Requires MongoDB transactions. The operator must ensure the backup directory is access-restricted; EJSON files and a SHA-256 manifest are verified before mutation. Scope and plan digest excludes only unrelated timestamps; edits to scoped records abort apply until re-reviewed. Every change checks the previous exact value, writes transactionally, and receives a post-commit verification. If commit outcome is uncertain, inspect first rather than rerunning blindly. Do not commit backups.

Offline unit tests:

    node --test scripts/cleanup-exact-demo-settings.test.mjs

This script does not claim that records outside its exact matching scope are verified. No production access or execution was performed by the implementer.
