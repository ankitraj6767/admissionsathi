# Official institution identity expansion (no ranking claim)

Reviewed 2026-12-26: 17 distinct source-linked institutions in eight states. The five NIRF manifests already contain 184 identities, but Arunachal Pradesh, Nagaland, Sikkim and Tripura had none. Several credible institutions appear only in NIRF rank bands or participant lists; we do not transform those into a numeric rank. This independent dataset serves the geographic gap without altering the existing NIRF exact-rank-and-score contract.

Sources: Ministry of Education Citizen Charter and annual report for NIT/IIT and central universities; Goa government directory for Goa University; Ministry of Health and Family Welfare reports for RIMS and NEIGRIHMS. Exact issuer pages corroborate functional campus/headquarters and the present institutional domain, rather than assumed locations from older domains or names. Historic source figures are excluded. Institutional source IDs are local provenance keys, not official registry numbers. No programme, current accreditation, clinical, facilities, eligibility, fee, score, research, or placement claims. Temporary campus locations are explicitly explained. No personal contact data.

State codes from [National Portal of India](https://www.india.gov.in/directory/contact-directory/state-uts) and [Telangana Transport Department](https://www.transport.telangana.gov.in/html/registration-statecodes.html). Northeast classification from [MoDoNER NEC Yearbook 2025](https://www.mdoner.gov.in/static/uploads/2025/08/4ee337cea2a08143726ab363a3ceae91.pdf#page=12). Goa uses established West region convention. Existing state/city rows are never overwritten; new geography receives counts only for inserted profiles. Recompute existing geography/category counts via the established reviewed count migration afterward if required.

## Offline review and later authorized import
```
node scripts/import-verified-institution-identities.mjs --validate-only
node --test scripts/import-verified-institution-identities.test.mjs
```
Dry run when connected to authorized DB (temporary environment variable as usual):
```
node scripts/import-verified-institution-identities.mjs --database=<explicit-db>
```
Apply only after reviewing dry-run digest, skipped/conflict scope, with `--apply --expect-digest=<reviewed-64-hex> --backup-dir=<new-folder-outside-repo>`. A snapshot transaction checks the digest, verifies exclusive native EJSON backups before inserts, then verifies committed insert counts. No updates, deletion, fuzzy matching, or ranking writes. Exact identity, published alias, known current/older institution domain, slug, or existing ranking-name conflict is conservatively skipped across **all** record states. Inactive/ambiguous geography or missing category fails the plan. Existing ranking ingestion remains untouched. No DB operation has been performed in preparing this package.
