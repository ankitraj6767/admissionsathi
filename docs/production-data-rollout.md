# Production catalogue evidence rollout

The files under `data/verified/` are reviewed **source manifests**, not proof that a record is already published in the production database. Check the actual database state and the live public site independently.

## Offline gate

Install dependencies, then run the offline release gate before a deployment:

```sh
node scripts/verify-release.mjs
node scripts/import-verified-colleges.mjs --file=data/verified/nirf-2025-cohort-4.json --validate-only
```

The four NIRF 2025 identity cohorts contain 140 distinct reviewed profiles. Ranks are historical **category ranks**, not overall rankings or admissions outcomes. Programme, fee, placement and examination manifests cover separate evidence scopes. They do not fill every field for all institutions.

## Authorized production connection only

1. Use an authorized, allowlisted database connection from a machine with normal access. Put the URI in a temporary environment variable, never a command history or repository file.
2. Verify the exact target database and current collection counts. Preserve real user accounts, existing enquiries, booking/consent history, manual records and current admin edits. Backups belong outside the repository in a private location.
3. Preview each import with its selected manifest. Review the skipped identities and evidence; do not force matches or fill unknown fields.
4. Apply only the approved exact preview digest with a unique verified backup directory. The script must stop if the source or relevant identity snapshot changed. Do not bypass transactions or unique-index conflicts.
5. After each commit, compare the inserted/updated IDs and counts, confirm a repeat preview proposes no duplicate inserts, and inspect the linked live public views. Record the source edition/cycle and the time of verification.

## Suggested ordering

- If an exact demo identity remains, use the reviewed demo cleanup workflow in [demo-catalog-cleanup.md](demo-catalog-cleanup.md) and [exact-demo-settings-cleanup.md](exact-demo-settings-cleanup.md). It is not a blanket wipe. Do not run seed or fresh-seed commands in production.
- Import new institution identities using the procedure in [verified-catalog.md](verified-catalog.md). Preview each cohort separately, preserve matching existing institutions, and reconcile duplicate or missing geography/category records.
- Import exact programme/course associations in [verified-programme-import.md](verified-programme-import.md) and [verified-programme-cohort-2.md](verified-programme-cohort-2.md). Programmes depend on verified institution and canonical course identity; unresolved or contradictory records should remain skipped.
- Apply fee schedules only after the exact programme relation exists, using [verified-programme-fee-evidence.md](verified-programme-fee-evidence.md). Historical and conditional fees are not a general annual cost.
- Review NIRF programme cohort placement evidence and JoSAA historical cutoffs using [nirf-placement-evidence.md](nirf-placement-evidence.md) and [josaa-source-methodology.md](josaa-source-methodology.md). Do not invent college-wide metrics or admission probability.
- Import source-linked editorial records following [official-editorial-import.md](official-editorial-import.md). Application windows and scholarship dates remain subject to changes from the issuer.

If any step fails or an authorized connection is unavailable, stop that database operation and keep the evidence staged. Continue safe repository work independently. A production release is not a database migration permit.
