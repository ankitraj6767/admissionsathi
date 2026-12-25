# Rank-neutral private and deemed university identity cohort

Reviewed 26 December 2026. 19 distinct non-government university identities: 17 classified by UGC's official historical consolidated **private university** listing and 2 in its separate **deemed-to-be university** list. Scope is identity and database ownership classification only; the Deemed enum represents institution legal classification, not ownership in the equity or legal sense. University institutional category does not establish any subject category, accreditation, current recognition or course approval. No fabricated rank, score, fee, admission or eligibility claims.

The evidence records exact issuer domain and campus or university administrative site, not regional information centres. Azim Premji University is represented once at the Karnataka Bengaluru campus; no other state university or campus is implied. Sikkim Manipal University refers to the listed Tadong/Gangtok institutional site, not the separately named Majitar technical campus. Usha Martin University's current issuer campus is Angara, not its Ranchi or Patna information offices; two independently confirmed issuer domains retained only for conflict detection. UGC historical spelling Sarla Birla is retained as an alias to issuer/state Act's Sarala Birla; its Ara village is in Jharkhand, not Ara in Bihar. St. Joseph University Nagaland is distinct from similarly named institutions elsewhere. O.P. Jindal Global University omitted while legal institution status across the historical private and later IoE frameworks is reconciled. No institution misclassified into existing Government-only importer.

The separate importer validates exact data against UGC private/deemed list URL and corresponding ownership-specific ID prefix, canonical issuer host, all five NIRF and all three government rank-neutral cohort identities plus its own cohort, and exact name/alias/domain/source marker/ranking conflict checks on stored records. It is insert-only and uses the same deterministic identity version and external verified exclusive backup contract; ownership is explicitly bound into snapshot digest. Existing conflicting editor records (including archived/deleted ones) are skipped, not updated, and unknown category/fee/ranking arrays remain empty. Existing geographic counter values are preserved. Static manifests would represent 255 distinct source identities if all eight earlier cohorts and this ninth are counted; this is not live database coverage.

```bash
node scripts/import-verified-nongovernment-institution-identities.mjs --validate-only
node scripts/import-verified-nongovernment-institution-identities.mjs --database=YOUR_DB
# After reviewing the preview and preparing a new off-repository backup directory only:
node scripts/import-verified-nongovernment-institution-identities.mjs --database=YOUR_DB --apply --expect-digest=REVIEWED_DIGEST --backup-dir=/secure/off-repo/backup
```

Requires temporary authorized MONGODB_URI for preview/apply. No DB connection or writes in development validation.
