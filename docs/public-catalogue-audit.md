# Read-only production catalogue audit

From an authorized environment using a temporary database connection:

```sh
node scripts/audit-public-catalogue.mjs --database=YOUR_DB
```

The command reports aggregate counts of public catalogue records, explicit source-linked fields, separately recorded metrics and exact historical demonstration markers. It never queries private user, lead or booking collections and returns no documents or contact data. Every count has a bounded query timeout; a failed read is an error, not a zero.

This is a coverage and cleanup check, not factual verification. A source URL or recorded numeric field may itself be outdated, incomplete or incorrect. Exact demo marker counts identify only known narrow patterns; zero does not prove all other records are true. Manually reconcile source/cycle/identity before changing records. Never run the seed or a wholesale delete based on this report.
