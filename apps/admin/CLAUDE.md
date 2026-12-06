# apps/admin — company approvals (local only)

Three tabs: **Waiting** (approve / reject), **Approved** (revoke access) and **Rejected or
revoked** (read only, with the reason the company sees). It runs
**only on this computer** (`next dev -p 3002 -H 127.0.0.1`) and is never deployed, so it costs
nothing. Start it with `pnpm dev:admin` from the workspace root, then open http://localhost:3002.
Use `localhost`, not `127.0.0.1`: Next's redirects use `localhost`, and the two hosts keep separate
cookies.

## How it talks to the backend

The browser never holds a token. Pages call this app's own route handlers; they call the live API
(the same routes as `apps/seller/scripts/approve-company.mjs`):

| This app | Backend |
|---|---|
| `POST /api/login` | `POST /auth/login`, then `GET /enterprise/admin/companies/pending` to prove the account is an admin. A non-admin gets no cookie. |
| `GET /api/pending` | `GET /enterprise/admin/companies/pending` |
| `POST /api/companies/{id}/approve` | `POST /enterprise/admin/companies/{id}/approve` |
| `POST /api/companies/{id}/reject` `{reason}` | `POST /enterprise/admin/companies/{id}/reject` (the company sees the reason) |
| `GET /api/companies?view=approved\|rejected` | none. Reads DynamoDB directly (see below) |
| `POST /api/logout` | none; clears the cookie |

- The session is the refresh token in the httpOnly cookie **`wad_rt`** (8 hours, `SameSite=Strict`),
  turned into an access token by `/auth/refresh` on every call (`withAdmin` in `lib/backend.ts`).
  A failed refresh clears the cookie and the page goes to `/login`.
- **Revoke = reject.** The deployed API has no suspend route (`/admin/enterprises/*` exists in
  `index.js` but isn't deployed or routed), and `reject` has no status check, so rejecting an
  ACTIVE company is how access is taken away. `getEnterpriseContext` then refuses it on every
  request. `approve` only accepts PENDING_APPROVAL (409 otherwise), so a revoked company comes back
  by editing its profile (`POST /enterprise/me` moves REJECTED → PENDING_APPROVAL), which puts it
  back under Waiting. "Access revoked" vs "Rejected" in the UI is just whether `approvedAt` is set.
- **Approved / rejected lists read DynamoDB directly** (`lib/companies.ts`): no deployed route
  lists them. GSI1 `gsi1pk = ENTERPRISE_STATUS#ACTIVE|REJECTED`, using this computer's AWS
  credentials (`aws configure`), `DATA_TABLE` and `AWS_REGION` from `.env.local`. **Read only.**
  Every status change still goes through the API, so the backend checks the admin and records who
  decided. Behind `withAdmin`, so only a signed-in admin can trigger the read. Only the fields in
  `FIELDS` reach the browser.
- `middleware.ts` sends cookie-less visits to `/login`. It also rejects non-GET `/api/*` calls whose
  `Origin` isn't this site. Every localhost port is one "site" to a browser, so a page on :3000 or
  :3001 could otherwise post an approval with this cookie attached.

## Who is an admin

**One account only.** `ADMIN_EMAIL` in `.env.local` (gitignored) names the single email allowed
to sign in. `/api/login` refuses any other email before calling the backend (`wrong_account`).
With it unset, nobody gets in, and `withAdmin` refuses every call too: the check fails closed.
The login form starts filled in with it. Keep the backend side matching: that account should be the
**only** member of the `EnterpriseAdmin` group, and `ENTERPRISE_ADMIN_EMAILS` should stay empty
or list just that email.

The backend's `requireEnterpriseAdmin` allows the Cognito group **`EnterpriseAdmin`** (in the
app's user pool) or an email in the Lambda's `ENTERPRISE_ADMIN_EMAILS`. Use the group:
access tokens carry `cognito:groups` but no email. Sign-in is email + password (`/auth/login`), so
the admin needs a native Cognito user, not a Google-only one. The site cannot grant admin rights;
the owner of the AWS account runs:

```
aws cognito-idp admin-add-user-to-group --region ap-south-1 \
  --user-pool-id <user-pool-id> --username <email> --group-name EnterpriseAdmin
```

## Security (threat model and controls)

Assets: the power to approve / reject / revoke real companies, the admin session (a 30-day
Cognito refresh token), company PII, and this computer's AWS credentials. Threats come from
other web pages in the same browser (every localhost port is one "site"), hostile domains
re-pointed at 127.0.0.1 (DNS rebinding), and other programs on this computer.

| Control | Where |
|---|---|
| Host allowlist `localhost:3002` / `127.0.0.1:3002`, else 421 (DNS rebinding) | `middleware.ts`, `lib/security.ts` |
| Non-GET `/api/*`: foreign `Origin` → 403, non-JSON → 415 (CSRF; a cross-site form can't send JSON) | `middleware.ts` |
| CSP with a per-request nonce (`strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'`); `'unsafe-eval'` + HMR socket only in dev | `middleware.ts`, nonce on the theme script in `app/layout.tsx` |
| `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, COOP/CORP, `Permissions-Policy`, no `X-Powered-By`; `Cache-Control: no-store` on pages and API | `next.config.ts`, `middleware.ts` |
| Session cookie `httpOnly`, `Secure` (browsers allow it on http://localhost), `SameSite=Strict`, 8 h | `lib/backend.ts` |
| ADMIN_EMAIL checked at sign-in **and on every request** (email from the ID token the refresh returns) | `withAdmin` |
| Sign-out revokes the refresh token in Cognito (`RevokeToken`, needs `COGNITO_CLIENT_ID`) | `app/api/logout` |
| Rate limits, in memory (correct for one local process): sign-in 10 / 15 min, decisions 30 / min, reads 120 / min | `lib/security.ts` |
| Input: JSON object bodies ≤ 8 KB (413), company id must be a UUID, reason 1–500 chars, credentials length-capped; invalid → 422 | `lib/security.ts`, route handlers |
| Errors: only our own messages reach the browser; raw API / AWS text goes to the server log | `errorResponse` |
| Outbound calls: https only, no redirects, 10 s timeouts (API and DynamoDB) | `lib/backend.ts`, `lib/companies.ts` |

Restarting the dev server resets the rate-limit counters.

**Dependencies (pnpm audit, 2026-12-07):** 9 advisories, none reachable from this site. Deferred,
**review 2027-01-07**:
- `cross-spawn` (critical/high, Windows command injection) and `minimatch` (moderate): only inside
  the `shadcn` CLI. The apps import `shadcn/tailwind.css` and never run the CLI. Fix with a pnpm
  override `cross-spawn@^7.1.1` (in-major), or drop `shadcn` from dependencies once its CSS is vendored.
- `postcss` < 8.5.23 (high/moderate): pinned by `next` (8.4.31). It processes only our own CSS
  at build time, never attacker input. Fix when Next updates its pin, or with an in-major override.
- All 696 packages have verified registry signatures. Dependency build scripts are off by
  default (`allowBuilds` in `pnpm-workspace.yaml`).

**AWS credentials:** the DynamoDB read uses this computer's default AWS credentials, which can do
far more than read. Least privilege: a dedicated IAM user/profile allowed only `dynamodb:Query`
on the `DATA_TABLE` table's `GSI1` index, selected with `AWS_PROFILE` in `.env.local`.

## Rules

- **Production.** `.env.local` points at the live API. Approve and reject change real companies.
  In browser automation, mock `/api/**` (see the owner/seller notes). Never let an automated
  click through to the real approve or reject routes.
- Website links are only rendered for `http(s)` values (`WebsiteLink`). Company-entered text is
  never used as a raw `href`.
- UI uses the shared tokens and Archivo like the other sites (see `apps/seller/CLAUDE.md`).

```
pnpm dev         # http://localhost:3002
pnpm lint
pnpm typecheck
```
