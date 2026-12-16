# FormGrid 1.0 — full-stack development release

A schema-driven visual form studio, not a wrapper around native Google Forms. Create forms visually, publish immutable versions, accept responses into a database, and optionally synchronize to a Google spreadsheet. JavaScript throughout. React 18 + Vite source; Node HTTP API with an optional NestJS gateway; SQLite development database and PostgreSQL adapter.

## Quick start (Windows, macOS, Linux)

Install Node.js **22.13 or later** (Node 22 LTS recommended). Extract the ZIP, open a terminal in `formgrid-fullstack`, and run:

```powershell
npm run start:offline
```

Open **http://localhost:3000** in your browser. Register a local account. This command uses the included offline development bundle (React 16 legacy runtime) and built-in SQLite. No `npm install`, Google account or PostgreSQL required. Do not expose the legacy bundle to the internet; `NODE_ENV=production` requires the modern build. SQLite uses Node's built-in `node:sqlite` API, which may emit an experimental warning. The default database file is `data/formgrid.db`. Stop with Ctrl+C. Data remains across restarts.

### Modern React development

```powershell
npm install
Copy-Item .env.example .env   # PowerShell; macOS/Linux: cp .env.example .env
npm run dev
```

Open **http://localhost:5173**. Vite proxies API calls to port 3000. The scripts use npm workspaces; if you prefer pnpm, run `pnpm install` then `pnpm dev` (requires pnpm 9 and npm on PATH for the launcher). npm and pnpm installation were not available in the build environment. Dependency ranges are declared, not locked. Generate and commit a lockfile after installation and audit it.

For the modern built frontend and API on one port:

```powershell
npm run build
npm start
```

Open http://localhost:3000. To use the NestJS adapter instead, run `npm run start:nest` after installing dependencies. It delegates requests to the same domain service/router as the native Node server. This is a thin NestJS gateway, not a separate implementation of all controllers.

## Use the application

1. Register an account (email and at least 12-character password). Sign in.
2. Select **New form**. Drag components onto the dotted grid or click them. Drag to move, resize with the handles, configure Layout and Style. Theme settings apply globally; per-element style overrides take precedence. Use the grid and zoom controls.
3. For a ready-made example, use the toolbar **Import JSON** icon and choose `examples/enrollment.json`. It includes a calculated total. Alternatively add a Calculated component and configure it in Rules. Rules supports conditional visibility, conditional required fields, sum, subtract, multiply, divide, average, min and max. Rule sources are ordered. Cycles are rejected.
4. Click **Save** to persist the draft on the server. The full-stack editor intentionally uses explicit saves, not automatic server persistence. Unsaved edits can be lost on reload. Preview supports local validation, desktop and mobile layouts and computed fields.
5. Optional: connect Google (instructions below). Enter spreadsheet ID/URL and worksheet in **Data**. Keep the response ID column enabled. If no spreadsheet is selected, responses are stored in the database only.
6. Click **Publish**. The application saves the draft, creates an immutable version and returns a URL such as `http://localhost:3000/f/<random-slug>`. The link works only on a device that can reach the host. On a deployed HTTPS domain, it will be shareable externally. No public hosting has been provisioned.
7. Open the published form, submit a response, then select Responses from the dashboard. View data, export CSV, see sync jobs, retry failed jobs, see published versions, close/reopen forms or duplicate a form. Duplicate clears the spreadsheet ID. Republish after modifying a draft.

## Google Sheets configuration

No Google credential is included. A spreadsheet ID alone is not authorization. Use a dedicated spreadsheet tab for each form; do not use a worksheet that already contains important data.

1. Create a project in Google Cloud Console. Enable Google Sheets API. Configure OAuth consent (test users while in testing mode) and create a Web application OAuth client.
2. Register the exact redirect URI `http://localhost:3000/api/google/callback` (or your HTTPS origin + `/api/google/callback`). In `.env`, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `PUBLIC_ORIGIN`. Generate a token encryption key: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` and set `GOOGLE_TOKEN_KEY`. Keep this key private and backed up; changing it without migration makes existing tokens unreadable.
3. Restart the server. Sign in at the same hostname as the redirect URI (localhost, not 127.0.0.1); for OAuth use the built/served frontend on port 3000. Click **Connect Google**, authorize and return to the dashboard. Ensure the account has edit permission for your spreadsheet.
4. In the form's Data tab paste the spreadsheet ID/URL, choose a unique worksheet name and **On first submission**. Save and publish. The backend checks spreadsheet access at publication. Actual edit access is proven only when a write succeeds.
5. On first valid response the queued worker creates the worksheet if absent, writes headers and the response in a batch. Later responses use fixed database sequence rows. The public response confirmation means the database accepted the response, not that Sheets has synchronized. Job status appears in Responses. The worker uses `RAW` values and encrypted refresh tokens, durable jobs, exponential retry and response-ID protection. Sync is eventual, not instantaneous. Test a dedicated spreadsheet before using real data.

The implementation requests `https://www.googleapis.com/auth/spreadsheets` because users paste IDs of existing sheets; it is broader than a Picker-based file-scoped integration. Public distribution may require Google OAuth verification, a privacy policy, and scope review. No Google Picker integration is included. Do not manually insert/reorder rows or columns in managed sheets; the database is authoritative. Header and row checks detect many conflicts but cannot prevent concurrent manual edits between the check and write. Renamed or removed fields retain original columns; added fields append columns. Destination and timestamp/response ID options cannot change after first publication; duplicate a form instead. Do not share or modify the underlying response sheet publicly.

## PostgreSQL and Docker (configuration included, not executed here)

Set `DATABASE_URL=postgresql://...` in `.env` after installing dependencies to use the PostgreSQL driver. Initial tables are created on startup. SQLite and PostgreSQL use parameterized SQL through a shared store API. This release uses `pg`, not Prisma, to keep the dependency-free SQLite route viable. A managed migration framework, backup policy and high availability remain deployment tasks.

For Compose, set `POSTGRES_PASSWORD` and `COMPOSE_DATABASE_URL` in `.env` (see example), then run `docker compose up --build`. Compose binds the HTTP port to localhost. Use a proper HTTPS reverse proxy and `COOKIE_SECURE=true` with `PUBLIC_ORIGIN=https://your-domain` for a network deployment. Run `npm test` before deployment. Docker images, PostgreSQL and NestJS adapter were not verified here.

## Tests and limitations

`npm test` requires only Node 22. Ten automated Node test cases passed in the build environment, exercising actual SQLite/HTTP registration, login/logout, ownership, versioning, public response validation, idempotency, closing and reopening forms, rule computation and cycle rejection, stable columns, queue retries, encrypted OAuth tokens and mocked Google API writes. Google is mocked; no live Google account was connected. `python tests/browser-smoke.py` is an optional real UI test requiring Python Playwright and Chromium (`CHROMIUM_PATH` configurable). In this environment Chromium blocked navigation to the local HTTP server, so the end-to-end browser test did not complete. The older standalone editor from the preceding release was tested separately; that is not a test of this integrated release. Modern Vite build, PostgreSQL, Nest adapter and Docker remain unverified because installation/network access was unavailable. All authored JavaScript was syntax checked.

## Security and operational limits

This is a development release, not an independently assessed production SaaS. Includes scrypt password hashing, hashed random sessions, HttpOnly/SameSite cookies, ownership checks, basic origin and request-rate controls, schema validation, parameterized SQL, AES-256-GCM token storage, OAuth state/PKCE, CSP, server-side calculations and CSV/Sheets formula-injection protection. It does not include email verification, MFA, password reset, advanced abuse/CAPTCHA protection, organization workspaces/RBAC, user deletion/data retention workflows, file or signature uploads, actual images (placeholder only), webhook/approval workflows, PDF generation, fully accessible drag-drop, production observability, deployment HA, or legal compliance certification. Local SQLite is intended for a single process. PostgreSQL multi-process worker claims are designed but untested. Before storing sensitive learner or institutional data, implement retention, backups, access reviews, incident procedures, and independent security/accessibility testing. Do not put real personal data into the development demo.

## Source layout

- `apps/web/src/app.js`: React designer, library, layout, property and style inspector, JSON/XML export.
- `apps/web/src/shell.js`: authentication, workspace dashboard, rule editor, published respondent UI, response management.
- `apps/web/src/styles.css`, `shell.css`: styles and responsive layouts.
- `apps/api/src/http.js`: HTTP routes, origin controls, static serving, application composition.
- `apps/api/src/auth.js`: passwords, sessions, OAuth token encryption.
- `apps/api/src/forms.js`: forms, versions, submissions and response operations.
- `apps/api/src/google.js`, `worker.js`: OAuth/Sheets REST client and durable sync worker.
- `apps/api/src/db.js`: SQLite/PostgreSQL schema and transaction adapter.
- `apps/api/src/nest.js`: optional NestJS gateway.
- `packages/core/index.js`: shared form schema, rules, validations and column planning.
- `examples/enrollment.json`: importable form template.
- `tests/`: automated tests and optional Chromium test.
- `docs/API.md`, `docs/ARCHITECTURE.md`: API and architecture notes.

## Version 1.1 release and GitHub publication

See [release notes](docs/RELEASE-1.1.md) for changes and limitations. The Docker production service now requires an HTTPS `PUBLIC_ORIGIN` and `COOKIE_SECURE=true`; configure TLS at a reverse proxy, set the matching Google redirect URI, and remove development origins from `ALLOWED_ORIGINS`. For a local HTTP demonstration, use `npm run start:offline` instead.

To publish to `isaacmuchunu/FORMGRID` from this release folder, install Git and GitHub CLI, authenticate as `isaacmuchunu`, and configure your verified Git email:

```powershell
gh auth login
git config --global user.email "YOUR_VERIFIED_GITHUB_EMAIL"
npm run publish:github
npm run publish:github -- --push
```

The first invocation performs a dry run and verifies tests. The second clones the existing main branch, retains old history on a backup branch, replaces the obsolete root `src`, and creates seven meaningful commits for the workspace, core, API, frontend, tests, deployment, and documentation. The final push is atomic and does not force-push. No credentials are embedded or historical dates fabricated. If GitHub CLI, Git, or the required permissions are unavailable, publication stops safely.

## Version 1.2

See [workspace and attachment release notes](docs/RELEASE-1.2.md) for new fields, permission matrix, API changes, validation limits and production caveats.
