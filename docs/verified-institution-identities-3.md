# Official institution identities, third rank-neutral cohort

Reviewed 26 December 2026. 16 exact institutional identities across seven states/union territories, with emphasis on Jammu and Kashmir, Ladakh, Bihar, Jharkhand and Himachal Pradesh. The Ministry of Education Citizen Charter 2025, UGC historical state university identity lists, and UT Higher Education Department identify these institutions. Current issuer websites identify the institution geography; a historical official document is used solely as a campus identity source for AIIMS Jammu. Sindhu Central University's 2026 orientation notice identifies its operating transit campus; the University of Ladakh is recorded once at the Leh headquarters and not duplicated as a separate Kargil campus. The older Srinagar description for Central University of Kashmir is not substituted for its issuer-listed Ganderbal Green Campus. Historical government lists are identity evidence only, not current recognition assurance or an admission-status claim.

No NIRF rank/score, fees, accreditation, approval, courses, placement, admission availability or eligibility inferred. No PPP institutes reclassified as Government. The resulting 52 rank-neutral manifest rows and 184 historical NIRF identities can coexist by exact identity guard; do not treat static 236 references as live DB coverage. Exact reviewed name, alias, canonical domain, subdomain or legacy domain collision skips existing records even if unpublished or archived. Existing rankings block insertion by exact institution name/alias; no rankings are imported. Existing geography/records remain untouched. The common importer keeps the same deterministic preview digest, external exclusive verified backup and transaction/postcommit count gates; explicitly select the new file:

```bash
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-3.json --validate-only
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-3.json --database=YOUR_DB
# Only after a reviewed preview and secure off-repository backup:
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-3.json --database=YOUR_DB --apply --expect-digest=REVIEWED_DIGEST --backup-dir=/secure/off-repo/backup
```

Use a temporary authorized MONGODB_URI for actual execution. This package has not connected to a live database or performed mutations. Existing cohort 1 remains the default.
