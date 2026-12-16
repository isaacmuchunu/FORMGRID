# FormGrid 1.1 — release notes

## Changes

- Published field IDs cannot change type even after removal and reintroduction.
- Initial Google Sheets synchronization checks the complete bounded worksheet, including cells outside the mapped columns and formula cells returning empty strings. Existing incompatible headers or occupied unrelated rows cause synchronization to fail safely. Use a dedicated response worksheet; do not reorder, insert or delete response rows.
- Production startup requires an HTTPS public origin and secure cookies. A reverse proxy must terminate TLS; local development uses `npm run start:offline`.
- Added a CI workflow and regression tests, plus an owner-authenticated GitHub publishing script with a backup branch and fast-forward-only push.

## Verification and scope

Local Node 22 tests cover the shared form engine, SQLite and HTTP API, and mocked Google OAuth / Sheets transport. They do not prove real Google API behavior. The React/Vite production build, PostgreSQL adapter, NestJS adapter, Docker and deployed browser flow remain to be verified. Chromium navigation to the local server was blocked by the environment (`ERR_BLOCKED_BY_ADMINISTRATOR`).

The core workflow is implemented; file/signature uploads, multi-user workspaces/RBAC, approval workflows and PDF generation are not included. The application needs a security review and deployment acceptance testing before handling production personal information.

## Four-month real development plan

- Month 1: production environment, PostgreSQL/Google integration acceptance, backups and security baseline.
- Month 2: workspace RBAC, file uploads, signatures and secure attachment storage.
- Month 3: approval workflows, PDF exports, dynamic data sources and observability.
- Month 4: accessibility, load testing, independent security assessment and release acceptance.

This is a prospective roadmap, not a record of past work. Git commits retain their actual creation dates.
