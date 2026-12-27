# Source-first historical rank cohort methodology

Historical rank tools should use official, independently reviewed issuer evidence. A source table is not a canonical institution profile, real-time vacancy list, confirmed admission, future cutoff or guaranteed admission probability. Keep the issuer's literal rank-list basis and scope visible throughout the workflow.

## Public evidence pilot

The [MCC final round-one 2026 allotment result](https://mcc.nic.in/document/final-allotment-result-for-round-1-of-ug-counselling-2026/) is a 1,272-page official document. The reviewed manifest `data/verified/mcc-neetug-2026-round1-ranks.json` accounts for 29,946 source records, including 29,623 plain allotted records grouped into 3,296 literal source rows. NRI-priority and CW secondary-rank rows are excluded from plain overall-rank comparisons. See [source evidence](mcc-neetug-2026-round1-rank-evidence.md).

The source observation includes the issuer's first and last **observed allotted** overall rank, source PDF page endpoints, exact institution label/address, programme, allotted quota, allotted seat category and plain allotment count. This is not an announced eligibility cutoff, applicant-category verification, future chance estimate or confirmed enrolment. Allotment count is not seat capacity. Do not translate Open to General, collapse PwD intersections or conflate different named quotas. Do not infer fee, NIRF rank, current course availability or current profile attributes from these source rows.

For CLAT, retain separate UG and PG rank lists, separate AIR and exact institution/programme/category rank values, reservation type and literal label, and source markers rather than numeric stand-ins. Source lists that do not explicitly supply a separate generic quota must not be labelled `All India` by assumption. JoSAA source ranks must not be put into a percentile field or converted using a guessed formula.

## Offline review

The optional offline tool `scripts/mcc-neetug-cutoff-dry-run.mjs` verifies the exact manifest digest, issuer metadata, unique scope and row accounting, and performs a narrow explicit reviewed crosswalk against a separately supplied catalogue snapshot. It does not access a database, create or publish a dataset, enrich source data, or produce an importable payload. Tests use controlled public catalogue fixtures, not current operational state. The output is a private review report: do not commit it or the input snapshot to a public repository.

```sh
node scripts/mcc-neetug-cutoff-dry-run.mjs --manifest data/verified/mcc-neetug-2026-round1-ranks.json --relations /private/reviewed-catalogue-snapshot.json
node --test scripts/mcc-neetug-cutoff-dry-run.test.mjs
```

Build the review snapshot from an exact, permission-scoped catalogue query projecting only the public catalogue fields necessary for the join. Use strict scalar canonical college and course references, one matching active relation, exact exam reference, published/non-deleted states, exact names/slugs/levels and reviewed institution-specific programme and admission evidence. Never read student records, leads, identities, contact details, credentials or other unrelated operational data. Duplicate/stale/copied/mismatched identities abstain, even if another copy appears valid. University and constituent campus identities are distinct. Missing links remain explicitly unlinked without fuzzy substitution. The review digest binds the decision output, not a permission to publish. Recheck against current live state before any write.

## Proposed immutable source storage

- `HistoricalRankCohort`: issuer, authority/round/cycle, examination identity, programme level, exact rank-list basis, source index and exact PDF URL/SHA-256, manifest hash, review date, extractor/schema version, accounted/excluded record counts, immutable cohort key.
- `HistoricalRankObservation`: immutable cohort key, exact source row ordinal and stable scope key, literal institution/programme/quota/allotted category, rank basis, first/last positive integer ranks or explicit documented missing marker where the issuer supplies one, endpoint pages, plain allotment count and observation content fingerprint. No inferred fees, seats, probabilities, current profile enrichment or generic active dataset pointer.
- `HistoricalRankCrosswalk` (independent later reviewed extension): optional canonical college, course and relation references per exact source institution/programme, with evidence and version; resolve one exact identity, preserve ambiguous and unavailable states, never edit immutable observation content to add a link. A source observation without a crosswalk remains source-only.
- Review and publication must be separate from immutable source storage. Each change to source bytes or scope becomes a new revision; withdrawal supersedes a review state, not destruction of source evidence. Unique cohort and observation keys plus literal scope constraints prevent duplicates. Source record and group counts reconcile exactly; unknown source markers and excluded special-priority scopes remain explicit. Mongo document validation alone is not immutability: restrict insert/find privileges, prevent ordinary update/delete routes, verify fingerprints and transaction boundaries, and create unique indexes only under a reviewed migration.

The proposed JSON Schema validators and unique index definitions are contained in `scripts/historical-rank-observation-schema.mjs`. The offline planner retains every exact source observation, without requiring or guessing canonical crosswalks. It exposes the append-only document plan in memory to a future reviewed writer; its CLI prints only public source counts and a deterministic plan digest. It does not install validators, create indexes, connect to a database or persist records. Scope and content drift reject on exact offline comparison. The initial schema deliberately accepts only the numeric, plain-allotted MCC evidence cohort; any future source with missing markers, other rank basis or extension needs separately reviewed schema versioning.

```sh
node scripts/mcc-historical-rank-storage-dry-run.mjs --manifest data/verified/mcc-neetug-2026-round1-ranks.json
node --test scripts/mcc-historical-rank-storage-dry-run.test.mjs
```

## Required safeguards before publication

1. Verify issuer URL, source hash, exact extraction provenance and known exclusion rules. Do not import enhanced/scraped third-party predictions or invented data.
2. Generate a strictly read-only audit with reviewed source digest, deterministic candidate counts and reasons. Recheck exact programme/exam identity and source scope on a fresh trusted read.
3. Prepare an append-only immutable cohort, with an explicit review of every known error or abstention. No generic predictor activation. Back up only touched records in the private approved workspace before any future additions.
4. In a separately reviewed writer, apply the cohort and observation inserts as one supported database transaction, validate exact identities and row count within the transaction, refuse partial application, then independently verify the read-back digest. Duplicate/revision conflict, unsupported transaction, source drift, unavailable database or provenance mismatch halts rather than silently broadens.
5. Publish separately only after a dedicated source-specific exact-scope consumer passes browser, API and data checks. Require confirmation of authority/cycle/round/rank list/programme/quota/allotted category. Do not fall back to earlier rounds or omitted quotas; preserve unsupported or uncertain evidence explicitly. Do not persist or transmit user-entered rank by default.
6. Review withdrawal and supersession separately; preserve historical evidence and never conflate source-only data with verified current programme availability.

The generic cutoff input model may permit looser quota/round choices and enrichment; it must not be repurposed for a source whose literal source scope, rank list and immutable per-row provenance cannot be expressed without loss. Continue the dedicated source-only explorer until the additive storage, administrative review and exact-scope reader are implemented and independently verified.
