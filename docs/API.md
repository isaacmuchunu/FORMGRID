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
