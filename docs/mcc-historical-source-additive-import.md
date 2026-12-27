# MCC historical source additive import (reviewed operator workflow)

This is a source-only historical observation tool, separate from generic `PredictorDataset` and `Cutoff`. The [official MCC 2026 UG final round-one source](https://mcc.nic.in/document/final-allotment-result-for-round-1-of-ug-counselling-2026/) is pinned by exact manifest/PDF hashes and provides 3,296 literal aggregate observations of plain allotments from 29,946 source records. No current admission guarantee, seat capacity, fee, percentile conversion, college identity inference or programme crosswalk is added. No generic active dataset or predictor is activated. See [source-first methodology](predictor-source-cohort-methodology.md).

## Default: offline review

```sh
node scripts/import-mcc-historical-rank-observations.mjs --manifest data/verified/mcc-neetug-2026-round1-ranks.json
```

This default command does not open a database, import, or create files. Check the public source counts and deterministic plan digest. The command permits only the pinned manifest; any byte change requires a new independently reviewed implementation/manifest revision.

## Separate read-only database preflight

A preflight needs the authorized target connection string, supplied via the private environment `MONGODB_URI` (never a command argument, file committed to a repository, or chat message) and an explicitly named database selected by the operator. The connected CLI requires verified TLS; do not disable certificate or hostname verification. If the environment uses a trusted operating-system CA, configure Node to use that trusted CA set, not a verification bypass.

```sh
node scripts/import-mcc-historical-rank-observations.mjs --manifest data/verified/mcc-neetug-2026-round1-ranks.json --check-db --database <reviewed-db-name>
```

The preflight reads only the two dedicated proposed namespaces plus `hello` topology metadata. The first version intentionally supports a verified writable replica set, with logical sessions and wire compatibility for collection/index creation in a transaction; sharded/standalone/ambiguous topology stops. It accepts exactly both missing namespaces, both exact empty schemas/index sets, or a complete identical existing source cohort. Mixed presence, unsupported schemas/indexes or row drift refuse without repair. The topology, exact namespace metadata, mode and fingerprints are bound into a state digest. Keep the connected preflight result and backup private. No write privileges, live validation enforcement or transaction commit success can be proven by a read-only preflight alone.

## Apply only after independent review

Only a subsequent, explicitly reviewed operator command may apply. The operator must verify exclusive schema/data-writer access for these two namespaces for the duration of preflight/review/apply. Do not run concurrently with another import or DDL operation. Use an existing owner-only backup directory outside the repository (POSIX permissions `0700`, or the exact protected NTFS Windows DACL described below). The script validates its owner and permissions, refuses symlinks and aliases, creates an EJSON file with exclusive creation and verified owner-only permissions, fsyncs the file, then reads back and verifies the hash. Never relax the backup protection to bypass this guard.

```sh
node scripts/import-mcc-historical-rank-observations.mjs --manifest data/verified/mcc-neetug-2026-round1-ranks.json --apply --database <reviewed-db-name> --reviewed-plan-digest <offline-plan-digest> --reviewed-state-digest <connected-state-digest> --backup-dir /private/owner-only-backups --exclusive-writer-confirmed
```

Both digests must correspond to the exact intended target and source. This is not a general-purpose migrator, upgrade or repair script. It refuses mismatching schemas or existing source content. The complete identical cohort is an idempotent no-write result. In the new/empty case, the backup contains only the dedicated namespaces' exact pre-state (metadata and affected records); no unrelated collection is read. The target is checked again after backup to reject drift. A single replica-set transaction creates new namespaces with validators/indexes only if both are absent, verifies that they are empty, inserts the immutable cohort and observations in bounded batches, checks count and exact per-row contents inside the transaction, and commits with majority write concern. Existing exact empty schemas are used without DDL. No update or delete is issued by the importer. [MongoDB's documented transaction restrictions](https://www.mongodb.com/docs/v8.0/core/transactions-operations/) require `local` read concern for creation of collections/indexes inside a transaction; cross-shard DDL is not attempted.

A known pre-commit failure aborts the transaction. Diagnostics report only the fixed operation stage, allowlisted error class, bounded numeric code, known transaction-label booleans and rollback state; raw driver errors and credentials are never printed. An uncertain commit response, unconfirmed rollback or failed post-commit independent read-back must stop and be inspected through read-only preflight; never assume rollback, retry writes blindly, delete, or overwrite. A post-commit mismatch does not justify an automatic deletion of published historic evidence. Source-observation storage is not public publication; a dedicated review/visibility workflow and exact-scope reader are separate work. Database schema validators do not by themselves enforce immutable storage: use an approved insert/read-only role for ordinary future access, with migration-specific DDL privilege scoped to these names only where supported.

## Disposable verification

`import-mcc-historical-rank-observations.test.mjs` connects only to a locally created loopback replica set via `mongodb-memory-server`. A vetted `MONGOMS_SYSTEM_BINARY` is required; the test never reads a live URI. Example:

```sh
MONGOMS_SYSTEM_BINARY=/private/disposable/mongod MONGOMS_RUNTIME_DOWNLOAD=false node --test scripts/import-mcc-historical-rank-observations.test.mjs
```

Tests cover new exact schema creation, strict documents/indexes, all observations exact, private backup/unchanged unrelated canary, idempotent no-write, mismatched schema refusal, induced failure after row insertion rolling back the new namespaces as one transaction, empty exact existing schemas, target-state digest drift, and changed row rejection. This verifies a disposable replica-set behavior, not actual privileges, topology or validation execution on any production deployment. The tested official MongoDB 7.0.14 binary was obtained via HTTPS and checked against the official published archive SHA-256.

### Windows private backup guard

Node's [Windows filesystem mode caveat](https://nodejs.org/download/release/v24.19.0/docs/api/fs.html#fschmode) means `0600`/`0700` alone do not prove Windows owner/group/other isolation. The Windows branch uses a fixed local PowerShell command with a separately passed literal path and [Get-Acl](https://learn.microsoft.com/powershell/module/microsoft.powershell.security/get-acl) plus [the .NET access-rule API](https://learn.microsoft.com/dotnet/api/system.security.accesscontrol.directoryobjectsecurity.getaccessrules) to verify the actual current process user's SID against the owner and access rules. It accepts only a local fixed NTFS partition, canonical non-device path, no reparse point in the path or ancestors, protected/canonical directory DACL with precisely one explicit current-SID FullControl allow ACE inheritable by files/directories, and exact inherited sole current-SID FullControl file DACL. It rejects extra/inherited directory ACEs even if they seem harmless; it does not provision, repair, or weaken ACLs. Administrator/System access-control configuration may require separate review; the deliberately narrow supported shape grants no extra explicit ACEs. The file is created exclusively, its owner, exact ACL, single-link file identity and parent are verified before writing backup bytes, then its content is flushed and checked by SHA-256 readback. POSIX owner/mode and directory-fsync checks remain unchanged.

An operator may separately prepare a new empty owner-only directory using Windows ACL tools; do not change ACLs on an existing user folder, share, or unrelated file. If any ACL, path, owner, drive type, file identity or verification command is uncertain, the importer stops without a database write. The `windows-private-source-backup.test.mjs` test exercises the actual local Windows ACL guard using only a generated temporary directory and dummy bytes. It must run on Windows: broad or inherited ACLs, reparse points, noncanonical paths, duplicate file create and malformed file ACLs must reject. A foreign-owner rejection is additionally tested if the disposable account can create this negative fixture; insufficient privilege to create that fixture is disclosed rather than weakening ownership verification. Do not count a skipped Linux test as Windows proof.
