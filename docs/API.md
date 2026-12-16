# HTTP API

All request bodies JSON (`Content-Type: application/json`). Errors use `{ "error": "message", "details": {"fieldId":"error"} }` where applicable. Authenticated routes use the `fg_session` HttpOnly cookie. All form owner operations scope by the authenticated user. Public routes require no account. IDs are strings; form `revision` and `version` are integers.

| Method | Endpoint | Request / result |
|---|---|---|
| GET | `/api/health` | DB status, Google configuration |
| POST | `/api/auth/register` | `{email,password}`; sets session cookie |
| POST | `/api/auth/login` | `{email,password}`; sets session cookie |
| GET | `/api/auth/me` | Current account |
| POST | `/api/auth/logout` | `{}`; invalidates session |
| GET | `/api/forms` | Owner's forms |
| POST | `/api/forms` | `{definition}`; form record |
| GET | `/api/forms/:id` | Owner form, draft and revision |
| PUT | `/api/forms/:id` | `{definition,revision}`; optimistic concurrency |
| POST | `/api/forms/:id/publish` | `{revision}`; immutable version/public slug |
| PATCH | `/api/forms/:id/status` | `{closed:boolean}` |
| GET | `/api/forms/:id/responses?after=0&limit=100` | Paginated items, stable columns, next sequence |
| GET | `/api/forms/:id/versions` | Published version list |
| GET | `/api/forms/:id/jobs` | Latest 100 synchronization jobs |
| POST | `/api/forms/:id/jobs/:jobId/retry` | `{}`; failed jobs only |
| GET | `/api/public/forms/:slug` | Version and public definition (no integration configuration) |
| POST | `/api/public/forms/:slug/responses` | `{version,values,idempotencyKey}`; response receipt |
| GET | `/api/google/status` | Configured/connected status |
| POST | `/api/google/connect` | `{}`; OAuth consent URL |
| GET | `/api/google/callback?code=...&state=...` | OAuth callback; returns to UI |
| POST | `/api/google/disconnect` | `{}`; deletes local tokens, attempts remote revocation |

Submission keys are UUIDs or 16–100 alphanumeric/underscore/hyphen characters. Reuse the same key with the same exact JSON payload for retries. A different payload using the same key returns 409. Draft revisions and stale published versions return 409. Validation returns 422 with field errors, closed forms 410, unauthorized access 401, missing/unowned form 404, request limit 429. A database response receipt does not imply external sync success.

## 1.3 — identity, workflow and reports

| Method | Endpoint | Authorization / input |
|---|---|---|
| POST | `/api/auth/verify` | Public; `{token}`; expiring single-use email verification |
| POST | `/api/auth/resend` | Signed-in user; `{}` |
| GET | `/api/workspaces/:id/invitations` | Owner/admin |
| POST | `/api/workspaces/:id/invitations` | Verified owner/admin; `{email,role}` |
| POST | `/api/workspaces/:id/invitations/:inviteId/revoke` | Owner/admin; `{}` |
| POST | `/api/invitations/accept` | Verified invitee; `{token}` |
| POST | `/api/workspaces/:id/transfer` | Verified owner; `{userId,password}` |
| GET | `/api/transfers` | Current user's pending outgoing/incoming transfers |
| POST | `/api/transfers/:id/accept` | Verified recipient; `{}` |
| POST | `/api/transfers/:id/cancel` | Transfer participant; `{}` |
| GET | `/api/forms/:id/approval-policy` | Form read permission |
| PUT | `/api/forms/:id/approval-policy` | Owner/admin; `{mode: "none" | "single" | "two-stage"}` |
| GET | `/api/forms/:id/responses/:responseId/approval` | Response read permission; current state/history |
| POST | `/api/forms/:id/responses/:responseId/approval` | Appropriate current reviewer; `{decision,step,comment}` |
| GET | `/api/forms/:id/responses/:responseId/pdf` | Response read permission; PDF binary attachment |

Approval response metadata is returned as `approvalStatus`, `approvalStep`, and `approvalMode`. Policy applies prospectively; Sheets jobs are gated on final approval. See release notes for behavior and limits.
