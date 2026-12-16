# FormGrid 1.4 — security and operations release

## Upgrade

Back up the database and external storage first. This release adds tables and indexes without destructive schema migrations. Use Node 22.13+; `pnpm install` for the modern frontend or optional AWS SDK, `npm test`, and `pnpm dev`. The offline bundle is development-only. Review `.env.example` and the configuration below. Do not expose SQLite/offline mode or a raw ClamAV TCP socket publicly. Configure TLS, secure cookies, and verified email in production. Existing DB attachments remain readable; only newly uploaded attachments are queued for S3 when enabled.

## Implemented features and limits

| Feature | Implementation | Verification / limitations |
|---|---|---|
| S3-compatible storage | DB staging, deterministic private object keys, retrying upload and deletion worker, hash/size checks, authenticated download | Mock store tests; live AWS/MinIO, IAM, bucket lifecycle and backup recovery unverified. Bucket and endpoint must remain stable. |
| Malware scanning | ClamAV INSTREAM adapter, content validation, reject infected or unavailable scans | Mock TCP protocol tests; actual ClamAV signatures, service deployment and scanner efficacy unverified. Production uploads fail closed without scanner. |
| Quotas | Logical attachment-byte quota per personal account or organization, serialized across forms | SQLite tests; PostgreSQL concurrent transactions unverified. Default 100 MiB. Not a total disk, bandwidth or pending object-deletion quota. |
| Retention | Owner policy (0/off or 1–3650 days), hourly bounded batches and manual purge | Local response values, approval comments and attachments are removed; object deletion is asynchronous. Pending reviews and pending/running/failed Sheets jobs are excluded. Existing Sheets, versioned S3 object copies, backups and downstream exports need separate disposal. Audit identifiers, submission hashes, approval decisions and signing evidence are retained. |
| Password recovery | Verified email only, generic response, hashed 30-minute single-use token, session revocation | Mock mail, SQLite tests. Does not disable MFA. In-memory request rate limits are single-instance; add a distributed limiter for scaled deployment. |
| MFA | RFC 6238 SHA-1 TOTP, encrypted seed, replay counter, eight random single-use recovery codes, password-confirmed setup and disable | RFC test vector, API tests. Manual secret entry, not QR enrollment; no WebAuthn or external IdP. Secure browser and recovery-code handling required. |
| Email delivery | Encrypted transactional outbox, leases, capped retries, provider idempotency key, payload cleared on success/terminal failure | Mock provider retry test. Delivery is at-least-once, not exactly once; provider idempotency window and duplicate handling must be monitored. No operator dead-letter replay UI. |
| Review notifications | Queue email for verified, eligible reviewers when a response enters a stage | Mock tests. Emails contain no response content, but may arrive after membership or workflow changes. |
| Custom workflow | Ordered editor, 1–12 stages, owner/admin role selection, distinct reviewers, snapshot per response | API tests. Linear stages only; no branching, delegated reviewers, SLA escalation, parallel approvals or automatic reassignment if members leave. |
| Digital signatures | Authenticated owner/admin enrolls P-256 browser key after password and MFA if enabled; signs server challenge containing response and form definition digests; evidence JSON with public key | API crypto tests. Browser WebCrypto/IndexedDB flow unverified; application-level signatures, not CA-backed, qualified signatures or PDF/PAdES. Private key browser-bound. Revocation does not invalidate prior mathematical verification. |
| Independent assessment | Not performed | Internal development tests are not an independent security review. |

## Configuration

- `SECURITY_KEY`: independently generated 32-byte base64 secret; required with Resend and for MFA. Never commit. Persist across restarts and back up separately. Changing without migration makes encrypted secrets/outbox unreadable. Mock test mail can run without the key; actual email cannot.
- `RESEND_API_KEY`, `EMAIL_FROM`: verified sender and provider credentials. Set `REQUIRE_VERIFIED_EMAIL=true` in development to require verification. Production always requires it. Registration queues verification; receipt of a message is not guaranteed.
- `ATTACHMENT_QUOTA_BYTES`: default 104857600. Existing data counts toward the limit. The per-file (2 MiB) and per-response (4 MiB) limits remain.
- `CLAMD_HOST`, `CLAMD_PORT`: private scanner endpoint. Set `REQUIRE_MALWARE_SCAN=true` to require scanning locally; production always requires scanning. Maintain signatures and restrict network access. Scanning runs before persistence completes, so scanner latency affects submission transactions.
- `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_PATH_STYLE`: optional object store. Set AWS credentials through the SDK credential chain (prefer scoped workload identity). Grant Get/Put/Delete only to the app prefix. Configure encryption at rest, private bucket policy and TLS; do not change the bucket while stored objects exist. S3 versioning and backup disposal require external lifecycle rules. The worker stages and reads small files; an outage leaves staged bytes in the database. Monitor `attachment_objects` upload/delete backlog and investigate orphan objects after timeout/crash; no automatic cross-bucket migration or reconciliation scanner is provided.

## Signature evidence

The JSON evidence includes the exact UTF-8 string signed, the ES256 (ECDSA P-256/SHA-256) signature in base64url P1363 (64-byte `r || s`) representation, key ID/fingerprint and public JWK, response ID/version, SHA-256 of stored response values and published form definition, signer identity, challenge and timestamps. Verify using the public key and exact payload bytes; the verifier must independently trust the key-to-signer association and compare hashes to the original stored bytes. A valid signature is not proof of a qualified identity, trusted timestamp, or an approval decision. It is distinct from the handwritten signature input. The browser stores private keys as non-extractable CryptoKeys in IndexedDB; this does not protect against malicious same-origin JavaScript. If storage is lost, revoke and enroll again. Retention preserves signed digest evidence and signer metadata; after response purge `responseMatch` is null.

## Production acceptance checklist (independent review required)

- Confirm PostgreSQL concurrent quota/retention, membership changes, approvals, login and reset; test database backups, restore and migrations.
- Perform dependency audit, SBOM, secret scanning, static analysis and authenticated multi-tenant penetration testing including attachment downloads, SSRF, upload bypasses and IDOR.
- Verify modern frontend build, keyboard/mobile interaction, WebCrypto enrollment and signing on supported browsers, and full API/browser flows over HTTPS.
- Verify real ClamAV with the standard EICAR test fixture in an isolated test deployment, fail-closed behavior and signature updates.
- Verify private S3/MinIO endpoint, encryption, IAM least privilege, integrity checks, object migration, outage/retry and retention lifecycle including versioned objects.
- Verify live Resend delivery, reset/invitation expiry, duplicate suppression, credential rotation, dead-letter monitoring and distributed rate limiting.
- Confirm retention/legal holds, backup and downstream Sheets deletion obligations, data-protection impact assessment and incident response. No legal signature certification is claimed.
- Commission an independent assessor to test the deployed system and document findings and remediation. Do not treat the passing regression suite as a production authorization.
