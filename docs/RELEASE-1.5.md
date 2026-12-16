# FormGrid 1.5 — production-readiness verification

This release closes implementation gaps in the existing 1.4 acceptance checklist; it is not a production authorization. The 1.4 feature set and README screenshot are retained.

## Existing checklist, evidence and remaining blockers

| Existing requirement | 1.5 disposition | Evidence / acceptance gate |
|---|---|---|
| Live AWS S3 / MinIO integration | Runnable test, awaiting live execution | Actual PUT/GET/oversize rejection/DELETE through AWS SDK; run on disposable MinIO in CI. AWS itself is not tested by MinIO. |
| Live ClamAV | Runnable test, awaiting live execution | Clean and standard harmless EICAR fixture via actual daemon. Fail-closed behavior already protocol-tested. |
| Live email delivery | Runnable, awaiting credentials and authorization | Explicit opt-in sends exactly one queued test email to a supplied recipient; provider acceptance and actual receipt are separate. |
| PostgreSQL concurrency | Runnable, awaiting live execution | Two real API instances sharing disposable schema: concurrent idempotency, sequencing, quota and rate enforcement, cross-tenant read denial. |
| Integrated browser/accessibility | Offline accessibility smoke passed; direct integrated browser pending | Actual legacy React editor rendered in Chromium: keyboard movement, insert, palette, field labels and live status. Modern browser build, respondent flow, screen-reader and full WCAG assessment still required. |
| Distributed rate limiting | Implemented, SQLite multi-connection tested | Atomic fixed-window database counters, shared HTTP enforcement, expiry, Retry-After, explicit trusted proxy IPs. PostgreSQL multi-replica check in CI. |
| WebAuthn / FIDO2 | Pending | Requires a verified maintained WebAuthn library, production RP origin, authenticator registration and authentication lifecycle tests. Existing TOTP remains unchanged. |
| Enterprise SAML / OIDC | Pending | Requires a maintained federation library, explicit account linking, a configured identity provider and live federation/security tests. No insecure placeholder is shipped. |
| Centralized SIEM integration | Implemented, mock collector tested | HTTPS bearer-authenticated audit delivery, shared leases, retry, stable event IDs. Live collector and monitoring validation required. |
| Disaster recovery exercises | SQLite online backup/restore exercise passed; production DR pending | Restored separate app instance with account, form version, response and isolation checks. PostgreSQL and object-store restore, key recovery and measured production RTO/RPO still required. |
| Software dependency vulnerability assessment | CI gate configured; results pending | npm audit requires a resolved dependency lock and registry access; local install/audit blocked. CI preserves exact resolution and JSON findings. No claim of zero CVEs. |
| Independent penetration testing | Pending external test | Not independent of development. |
| Independent security assessment | Pending external assessor | Not independent of development. |

## Distributed limiter

All API instances sharing a database share counters. Fixed windows are atomic and expire, with `Retry-After` on rejection. A request just before a boundary can be followed by a full new window; this is not a sliding-window or DDoS mitigation system. Maintain synchronized clocks. Set `TRUSTED_PROXY_IPS` only for the immediate edge proxy addresses, and configure those proxies to **replace** X-Forwarded-For with a single validated client IP, never append untrusted header input. Without this setting, forwarded headers are ignored. The service fails closed if the database cannot enforce a limit. Use PostgreSQL for horizontal deployments; SQLite shared-file tests are not a distributed-filesystem recommendation. Hashes pseudonymize, not anonymize, network identifiers.

## Centralized audit collector

`SIEM_URL=https://collector.example/ingest` and `SIEM_TOKEN` must both be configured. Collector receives JSON `{schema,event_id,event_type,occurred_at,actor_id,form_id}` with a stable `Idempotency-Key` HTTP header. No form answers, email addresses, password material, MFA codes or OAuth tokens are exported. Audit IDs remain sensitive. Delivery is at least once; collector deduplicates by `event_id`. The worker retries failures with bounded exponential delay and leases, keeping the underlying audit record. Existing events are eligible for backfill. Protect collector credentials, apply retention/access policies and monitor backlog via `SELECT status,COUNT(*) FROM siem_delivery GROUP BY status`. This is a generic HTTPS collector adapter, not a certified Splunk/Sentinel connector. Event coverage is limited to recorded audit events.

## Live checks

Run `npm install` first in a trusted environment. Export variables in the current shell; the test harness does not implicitly load a production `.env`. **Never point tests at a production resource.**

- `FG_TEST_POSTGRES_URL`: disposable PostgreSQL URL with schema creation privilege. Run `npm run test:live:postgres`. Only the random test schema is dropped by the harness.
- `FG_TEST_S3_BUCKET`: disposable private bucket; set the AWS SDK credential chain and optional `S3_ENDPOINT`, `S3_REGION`, `S3_PATH_STYLE`. Run `npm run test:live:s3`.
- `CLAMD_HOST`, `CLAMD_PORT`: isolated, signature-initialized daemon. Run `npm run test:live:clamav`.
- `FG_SEND_LIVE_TEST_EMAIL=yes`, `FG_TEST_EMAIL_TO`, `RESEND_API_KEY`, `EMAIL_FROM`: explicitly approved recipient and verified sender. Run `npm run test:live:email` once, then confirm receipt. Do not add email credentials to Git or use this on pull requests.

CI uses disposable PostgreSQL, MinIO and ClamAV containers; container tags and resolved dependency versions should be pinned to reviewed digests/locks before production deployment. CI success is not assumed until a run reports it. Run `npm run audit:dependencies` after installation, review findings, and record remediation or documented risk acceptance. A clean advisory audit does not establish vulnerability-free software.

## Recovery exercise

See [DISASTER-RECOVERY.md](DISASTER-RECOVERY.md). Backup files include authentication and encrypted integration state and must be encrypted/protected outside the application. SQLite backup uses SQLite's online backup API, validates integrity and foreign keys, and refuses to overwrite an existing destination. It is not a substitute for recovering external objects, secrets or PostgreSQL.
