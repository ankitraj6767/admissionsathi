# Verified education-loan provider identities — cohort 1

Seven official public-sector bank identities only, reviewed 26 December 2026 (IST). Government classification evidence: Department of Financial Services, Public Sector Banks, https://www.financialservices.gov.in/public-sector-banks (also https://financialservices.gov.in/banking). The bank-specific information pages are in data/verified/loan-providers-1.json. Six pages were directly read; State Bank of India's official page was confirmed by indexed issuer content, but direct automated opening was unavailable, so the evidence note explicitly says so. The PM-Vidyalaxmi application portal remains a separate funding resource, not a lender.

No rate, loan amount, repayment term, collateral condition, subsidy eligibility, approval, abroad flag, processing cost or product is staged, including no implicit false flags. Lender identity evidence scope/date is distinct from a rate effective date. The admin can manage identity source URL, checked date and note; the publication source gate rejects missing/unsafe evidence, impossible dates, known demonstration identity repurposing, and conflicting recorded numeric bounds. Existing legitimate legacy records survive unrelated edits. Old and new financial terms, if later supplied by editors, remain explicitly unverified unless separately verified by a future product-specific dated evidence process. Source scope does not certify them.

The additive importer uses a strict repository-reviewed exact bank name, slug/type and URL allowlist. It never mutates or republishes an original fictitious provider. All existing provider records including drafts, archived and soft-deleted rows are considered; exact name/slug, reviewed alias/domain or deterministic-ID collision blocks that new row. Even a demonstrably fictitious slug collision requires separate manual resolution, rather than copying old financial claims. Alias/domain lists are conservative collision blockers, not evidence to claim an existing record's identity. No financial records, calculations, user records, leads or products are read or written.

Validate offline:
    node --conditions=react-server --import tsx scripts/import-verified-loan-providers.mjs --validate-only

Preview with temporarily authorized MONGODB_URI in process environment:
    node --conditions=react-server --import tsx scripts/import-verified-loan-providers.mjs --database=YOUR_DB

Review every proposed insertion and skip reason. Apply only with exactly reviewed snapshot digest and unique secure backup folder outside the repo:
    node --conditions=react-server --import tsx scripts/import-verified-loan-providers.mjs --database=YOUR_DB --apply --expect-digest=REVIEWED_64_HEX --backup-dir=SECURE_BACKUP_DIRECTORY

Apply requires unique slug index, snapshot transaction, verified private EJSON backup and post-commit identity-only insert checks. Any changed digest aborts before mutation. If commit verification is ambiguous, inspect before retrying. No live database connection or writes performed by implementer.
