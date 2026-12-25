# Exact-demo catalogue cleanup

This migration is a surgical cleanup of the original Admissionsathi demo seeder, not a reset and not a broad text search. It is read-only unless explicitly invoked with --apply, and neither invocation embeds credentials.

## 1. Prepare

- Confirm the exact production database name and ensure nobody is editing the catalogue. Freeze writes if possible. Import reviewed real college records first so public discovery remains useful.
- Use an existing secure environment to supply MONGODB_URI. Do not paste credentials into the command, backup or Git history.
- Store the backup in an access-restricted directory outside the checkout. It contains full original BSON records of **only planned mutations**. Take an independent normal database backup before production migration as well.

## 2. Preview

```bash
npx tsx --conditions=react-server scripts/cleanup-demo-catalog.ts --database admissionssathi
```

Review collection-by-collection delete/update counts, warning counts, and SHA. Default plan does not mutate users, actual leads/bookings, historical prediction sessions, comparisons, saved items, analytics, audit history, payments, or CRM activities. It counts affected external references rather than deleting actual user relationships.

If confirmed synthetic CRM cleanup is separately authorized, use the same exact command with `--include-confirmed-demo-operations`. The opt-in is part of the digest. A fixture lead must match original seed reference, identity, phone/email, score, stage, source, consent and course preference; it must have only exact seed activities and any linked booking must be an unpaid, unrescheduled, uncontacted seed booking. Real contact/audit/notification activity, payment, account link, duplicate or a nonmatching field blocks deletion. Other user/accounts and operational collections are not deleted.

## 3. Apply only the reviewed plan

```bash
npx tsx --conditions=react-server scripts/cleanup-demo-catalog.ts --database admissionssathi --apply --expect-plan-sha <dry-run-sha> --backup /private/backup/demo-cleanup-unique.ejson
```

Use the opt-in flag on **both** preview and apply if intended. The script verifies the prior plan SHA, writes an exclusive (no-overwrite) backup with private permissions, fsyncs and reads it back, validates BSON IDs, then replans inside a snapshot transaction. Any drift or mismatched update/delete count aborts. No destructive non-transaction fallback exists. If the deployment does not support transactions, stop and review; do not manually issue loose deletes. Read the post-commit plan/warnings and verify public/admin views.

The catalog cleanup uses original synthetic college identity with the explicit canonical notice, synthetic cutoff dataset filename and notice, exact sampled resource/news/review/article fingerprints, field-level demo exam and course signatures, and scholarship placeholder + seed identity/details. Exam dates must match original seed calendar math; changed or unproven date fields are retained for review. Fictional lender products are removed only with seed financial signatures; historical lender/counsellor relationships are not broken intentionally. Drafted/disabled records with historical references require editorial follow-up. This is not a guarantee that every demo value was proven: inspect warnings and record-level source evidence. Geo/course counts must be recalculated from real published colleges after the cleanup; use the reviewed production-safe recount, not the old full seeder.

The migration does not touch seed accounts, authentication, configurations, default forms or legal pages. Do not use `npm run db:seed` against production. Keep the backup private. Full restoration (if required) should be deliberately planned from EJSON preimages and verified against post-cleanup state, not blindly overwrite later editor updates.
