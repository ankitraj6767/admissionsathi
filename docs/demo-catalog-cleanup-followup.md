# Follow-up verified catalogue cleanup and recount

Use only after the first exact-demo catalogue migration has committed and the reviewed real institutions were imported.

The previous demo seeder originally assigned `email_verified` to its anonymous synthetic sample reviews. Repository commit [2bc492fc](https://github.com/ankitraj6767/admissionsathi/commit/2bc492fccbc36bcde455d421aa4218820ed72c72) changed that fixture status to `unverified`, but old rows remain. This pass requires the exact complete fixture identity/title/text/pros/cons/rating formula, a removed known fictional college identity, and zero actual user/email/ipHash to delete them. Real submissions and document-verified reviews are not touched.

An initial timestamp-anchored scholarship cleanup can leave an original demonstration listing when updatedAt differs from its seed run. This pass instead requires the exact original demo provider and identity, canonical placeholder URL, body, eligibility, fee/benefits, targets and original generated day-1 to day-28 two-month window, with no independent editorial additions. The two real AICTE schemes stay as official portal-linked records; only the live-audited pre-existing September 1 / November 28 2026 demo date pair and matching remaining seeded fields are removed. No official replacement dates or eligibility are invented.

Recalculate denormalized public college counts from the actual published, nondeleted, non-demo college records, deduplicating each institution's relation IDs. Update only the changed count fields on cities, states, course categories, courses and exams; count published courses for category course totals. Editorial timestamps and content stay unchanged by recount.

Dry-run (default):

```bash
npx tsx --conditions=react-server scripts/cleanup-demo-followup.ts --database admissionssathi
```

Separate opt-in for deleting exact, already-scrubbed demo counsellor identities only if unreferenced: add `--remove-unreferenced-demo-counsellors` on **both** dry-run and apply. A real user link or lead, booking, staff activity, notification, audit, analytics or known homepage selection reference retains a disabled identity. No actual user account, lead, booking, payment, relationship or operational history record is deleted by this pass. Only an aggregate existence/count of exact reverse `users.counsellorProfile` links is checked; no account record is loaded or modified.

Review the plan counts and warnings. Obtain a full normal database backup separately. Then apply only the exact reviewed SHA:

```bash
npx tsx --conditions=react-server scripts/cleanup-demo-followup.ts --database admissionssathi --apply --expect-plan-sha <dry-run-sha> --backup /private/new-followup-backup.ejson
```

Keep credentials in a secure environment. Keep the mutation-only BSON EJSON backup in a private absolute path outside the checkout. The script never overwrites an earlier backup, verifies the written SHA and BSON IDs, then replans inside a snapshot transaction; plan drift or mismatched operation counts aborts the transaction. This is not a general purge. Review warnings and the post-commit replan, and validate live public and admin views. Invalidate/rebuild cached directories after verified data changes. Do not run any demo seed on the live database.
