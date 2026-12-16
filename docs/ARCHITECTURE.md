# Architecture and data lifecycle

```text
React designer → schema model → draft API → database
                              ↓
                         publish version → /f/:slug
                                                ↓
                                      respondent / rule evaluation
                                                ↓
                                      authoritative server validation
                                                ↓
                                      transaction: response + outbox
                                                ↓
                                      worker → Google Sheets API
```

The shared core is free of Node-specific imports and is reused in browser and backend. Each component has a stable ID, semantic type, position/dimensions, validation and appearance overrides. JSON is canonical. XML is an export of the same definition. XML import and XSD are not included. Calculations use an allowlisted operation tree; visibility and required conditions are resolved by dependency traversal. No arbitrary code execution. Desktop uses artboard coordinates, mobile stacks in reading order; conditional hidden fields leave gaps in desktop absolute layouts. The editor supports an expandable artboard up to 16,000 px in the validated schema.

Database tables: `users`, `sessions`, `forms`, `versions`, `submissions`, `google_connections`, `oauth_states`, `sync_jobs`, `audit`. Owner-scoped queries prevent cross-account access. Form publication and response writes use transactions, optimistic draft revisions and row locking on PostgreSQL. SQLite operations are serialized in-process. Published versions are immutable; the current version is a pointer on the form record. A submission has a database UUID, version, stable sequence and idempotency key. A unique worksheet key prevents two FormGrid forms from binding the same worksheet. Stable column IDs and the prior header labels are maintained even after field renaming/removal.

External synchronization is eventually consistent. A pending job is persisted with the response in one transaction. The worker leases jobs, retries failures and writes deterministic destination row `sequence + 1` (header row 1). Existing response IDs prevent overwriting another response. Google API quotas, OAuth expiry, manual spreadsheet edits and network outages can delay/fail jobs. Credentials are never part of exported form definitions. The server retains submitted data even if synchronization fails.

Production review: adopt schema migrations, rotate secrets with a migration procedure, use external distributed rate limiting and abuse protection, add retention/deletion and account lifecycle controls, monitor leases and failures, run independent security/accessibility assessments, exercise backups and failover, and test PostgreSQL concurrency and Google API live integration. Use a dedicated managed worksheet per form. Avoid manual row or column changes.
