# Rank-neutral government institution cohort 2

Source review: 26 December 2026. Nineteen distinct government institution identities across eight states, including additional regional universities, central tribal university, a women's university, medical institutes and engineering campuses. Sources include Ministry of Education's 2025 Citizen Charter, a Ministry parliamentary response, PMSSY institutional establishment notices, UGC state university list, Odisha Higher Education Department, and exact institution sources for campus geography. Legacy domains and aliases are conflict markers, never automatic migration instructions. University headquarters and current transit campuses are expressly identified; no future campus assumption. Source note records identity only, no numerical NIRF ranking, score, fee, admission, eligibility or recognition claim.

The existing importer defaults to cohort 1; select cohort 2 explicitly:
```bash
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-2.json --validate-only
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-2.json --database=YOUR_DB
# After explicit review and external backup directory preparation:
node scripts/import-verified-institution-identities.mjs --file=data/verified/official-institution-identities-2.json --database=YOUR_DB --apply --expect-digest=REVIEWED_DIGEST --backup-dir=/secure/off-repo/backup
```

No DB access from development. Existing exact name, alias, website, legacy domain, source marker or ranking conflict skips insertion (including unpublished/deleted editor records). Existing geography counters are preserved; newly created geography receives only inserted profile counts. Re-run existing authorized counter recalculation after actual imports where applicable. No rank writes, no existing profile update, no seed invocation. Existing first cohort validation and transaction/backup contract are unchanged.
