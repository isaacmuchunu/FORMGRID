# FormGrid 1.2 — organizational workspaces and attachments

## New capabilities

- File and signature fields in the visual palette, respondent view and preview. File fields support one PDF, JPEG or PNG, maximum 2 MiB each and 4 MiB total decoded attachments per response. Public submission JSON is limited to 7 MiB; other API requests remain limited to 1 MiB.
- Handwritten signature pad supports mouse, touch and stylus, clear and redraw. Validated vector strokes are converted to an SVG composed exclusively of numeric points. The result is evidence of a drawing, not a verified identity or cryptographic signature.
- Attachments and metadata are committed with the response in one transaction; the response and Google Sheets receive references rather than binary content. Downloads are authenticated, response-role scoped, sent as `application/octet-stream` with `Content-Disposition: attachment` and `nosniff`. SHA-256 is recorded for integrity. File signature checks are not malware scanning or complete file-format validation.
- Workspace selector, creation, member management and role-aware form dashboard. Existing personal forms remain personal; no destructive database migration. New workspace forms use the workspace owner's Google connection. Only the owner changes destination settings. Admins can publish a configured destination; editors can create or modify drafts; analysts can view/export responses; viewers can read form definitions. Admins cannot promote or remove other admins or alter the owner. Membership changes apply to subsequent API requests.
- Add members by exact registered email; this is direct membership provisioning, not an email invitation workflow. Existing registration does not verify email ownership. Before public production use, deploy verified identity or an administrator-verified provisioning process. No workspace ownership transfer, automatic migration of personal forms, SSO, antivirus scanning, external object storage, storage quotas or retention/deletion workflows in this release.

## Permissions

| Capability | Owner | Admin | Editor | Analyst | Viewer |
|---|---|---|---|---|---|
| Read form | yes | yes | yes | yes | yes |
| Create/edit/duplicate | yes | yes | yes | no | no |
| Publish/close/retry sync | yes | yes | no | no | no |
| Read/export responses/download attachments | yes | yes | no | yes | no |
| Manage non-admin members | yes | yes | no | no | no |
| Manage admins | yes | no | no | no | no |
| Change Sheets destination | yes | no | no | no | no |

## API

- `GET /api/workspaces`: memberships for the current account.
- `POST /api/workspaces` `{name}`: create workspace (caller becomes owner).
- `GET /api/workspaces/:id/members`: owner/admin only.
- `PUT /api/workspaces/:id/members` `{email,role}`: add or update registered account. Roles: `admin`, `editor`, `analyst`, `viewer`.
- `POST /api/workspaces/:id/members` `{userId}`: remove member.
- `POST /api/forms` `{definition, workspaceId?}`: create personal or workspace form. `GET /api/forms` lists authorized forms with `workspaceId` and `role`.
- `POST /api/public/forms/:slug/responses`: file field value `{name,mime,data}` (standard base64); signature value `{strokes:[[[x,y],[x,y],...],...]}` with integer x 0–1000 and y 0–400, max 5,000 total points. Same idempotency key and payload safely retry.
- `GET /api/forms/:id/attachments/:attachmentId`: protected attachment download. Response metadata includes `attachmentId`, `name`, `mime`, `size`, `sha256`.

## Verification and rollout

Run `npm test` with Node 22.13+. 14 tests passed in SQLite including HTTP RBAC, revocation, foreign-account denial, attachment atomicity and idempotency, safe download headers and spreadsheet references. Source and offline bundle syntax checks passed. Live PostgreSQL, Google OAuth, modern React build and integrated browser flow were not verified. Chromium local-server navigation was blocked by environment policy. Back up existing database before upgrading. Database growth from binary payloads and public upload abuse require quotas, monitoring and a malware scanning pipeline before public deployment. Attachments are stored as base64 in the SQL database, not encrypted individually; use encrypted storage/backups and TLS in production.
