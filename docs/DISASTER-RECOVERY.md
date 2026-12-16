# FormGrid recovery runbook and exercise evidence

**Scope:** the existing production-readiness requirement. Local SQLite recovery is exercised; real production infrastructure, service dependencies, recovery time objectives (RTO) and recovery point objectives (RPO) are not yet certified.

## Local SQLite

1. Select an approved protected destination, separate from the live DB. `npm run backup:sqlite -- ./data/formgrid.db ./backups/formgrid-2026-12-16.db`. The destination must be new; a live `.db` file must not be copied without WAL handling.
2. Record UTC backup completion, size and checksum. Encrypt the backup at rest and restrict access. The command does not itself encrypt the resulting database.
3. Preserve `SECURITY_KEY`, `GOOGLE_TOKEN_KEY`, private bucket configuration and other required deployment secrets in separate authorized secret storage. Do not place them in the backup manifest or Git.
4. Restore into a fresh isolated directory, not the live DB. Start FormGrid with the restored `SQLITE_PATH`, disable external email, Sheets, SIEM and object workers or isolate network destinations so historical jobs cannot send again. Use test-only credentials. For a production restore, reconciliation and controlled worker activation are mandatory.
5. Validate database integrity, owner login, published form versions, response content, cross-tenant denial, attachment references and job reconciliation. Record restoration duration and last available response time. `npm test` runs the automated local recovery drill (two app instances, no external workers).
6. After approval, quiesce writes, restore selected consistent recovery point, rotate compromised sessions/secrets as appropriate (do not rotate encryption keys without migration), reconcile external writes, and reopen traffic.

## PostgreSQL and S3 (requires deployed services)

- Define RPO/RTO with service owners. Use encrypted scheduled PostgreSQL base backups plus WAL archiving/PITR, or managed equivalent. A `pg_dump --format=custom` logical snapshot is useful for restore drills but alone is not continuous PITR.
- Exercise `pg_restore --exit-on-error --no-owner --dbname=<new-isolated-db> <approved-snapshot>` using a dedicated empty database. Never use a production connection string. Record actual restore timestamp and PostgreSQL version.
- Back up object data and retention/deletion state at the same recovery boundary. Recover into a separate private bucket. Verify the database's attachment object keys, recorded SHA-256 and sizes against restored objects. Reconcile pending object uploads and deletes, Sheet row IDs and queued mail before allowing workers to run.
- Validate ownership/membership, credentials (separate secret restore), authorization, signature evidence, pending approvals, form versions, submission counts, downloads and background processing in the recovered isolated stack. Measure RTO and RPO against approved targets. Require sign-off and retain exercise records.

No PostgreSQL/S3 disaster recovery has been executed in the local build environment. A genuine production exercise requires a representative deployment and its owners' approval.
