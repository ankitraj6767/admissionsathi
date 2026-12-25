# Verified programmes: second institution cohort

The 30 source-linked programme rows across 12 imported NIRF 2025 institutions in `data/verified/programmes-2.json` are paired with `data/verified/programmes-2-mapping.json`. This is an explicit repository-reviewed allowlist. Each candidate programme's exact institution, title, level/duration, official institutional and admissions/evidence URLs, study mode if present, and date must match the reviewed data. Source/category prefixes include Pharmacy (P), Dental (N), Architecture (A), Agriculture (G) and Law (L), with the corresponding exact 2025 NIRF URL. Jamia Hamdard's historical root website and exact reviewed current root website are accepted only for its exact identity and official source note; the importer never modifies the profile website.

Canonical matching is intentionally strict. Exact existing BDS (name, slug, published status, category ID/name, level/duration) in the unique active legacy medical category or dental category is reused. If absent and no conflicting name or slug exists, create only under the unique active dental category. Any conflicts are skipped, never overwritten. M.Pharm Pharmaceutics and Pharmacology remain distinct specific canonical identities; generic M.Pharm is not repurposed. Architecture and agriculture/allied courses use the mapped existing active categories; no speculative categories are created. Five-year law degrees map explicitly to Integrated. Only the documented SPA B.Arch full-time mode is attached to a new relation; unknown study modes remain absent. No admission-open status, fees, eligibility or cutoff values are invented.

Run the existing importer from the repository root with an authorized temporary `MONGODB_URI` (never commit credentials). The second cohort may be staged before the corresponding colleges/categories are imported; dry run will skip unmatched identities safely:

    node --conditions=react-server --import tsx scripts/import-verified-programmes.mjs --file=data/verified/programmes-2.json --database=YOUR_DB

Review every insertion and blocker. Apply only against the exact reviewed digest, with a unique secure backup directory outside the repository:

    node --conditions=react-server --import tsx scripts/import-verified-programmes.mjs --file=data/verified/programmes-2.json --database=YOUR_DB --apply --expect-digest=REVIEWED_64_HEX_DIGEST --backup-dir=SECURE_BACKUP_DIRECTORY

Plan digest now includes hashes of both reviewed cohort-two files and version 3. Prior dry-run digests must be regenerated. Transactional snapshot planning, backup verification, unique index gates, insert-only canonical/relation writes, atomic college associations and post-commit verification remain as described by `docs/verified-programme-import.md`. No database connectivity or mutation is required for offline testing:

    node --conditions=react-server --import tsx --test scripts/import-verified-programmes.test.mjs scripts/import-verified-programmes-cohort2.test.mjs

The dry-run test uses an in-memory mocked database and verifies one snapshot transaction, only reads and abort, and no writes or commit. The actual production preview and apply are the operator's responsibility.
