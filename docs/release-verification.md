# Offline release verification

With dependencies installed, run:

```sh
node scripts/verify-release.mjs
```

This checks lint, unit tests, the source-evidence and migration **offline** tests, an equivalent production build, and the no-ISR build guard. It explicitly blanks MongoDB and authentication environment variables so local environment files cannot load live credentials; the app supplies its fail-closed build placeholders, and mock/console/local delivery providers. It never invokes an import in apply mode, seed command, or production data migration. The gate is safe for a developer checkout, but not a substitute for authenticated staging or production checks.

Use `node scripts/verify-release.mjs --plan` to inspect the offline gate steps without running them. Run only the lint and tests using `node scripts/verify-release.mjs --tests-only`. The full Next build includes TypeScript verification. The fee test also works with Node's tsx loader, for environments that cannot natively import TypeScript from MJS.

After a tested push, confirm the exact Git commit's deployment status, live public routes, access control in a safe test account, and the availability of source-backed records. Never print or commit production credentials; database imports require a separate reviewed dry run, verified backup and transaction.
