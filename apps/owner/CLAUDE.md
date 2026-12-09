# apps/owner — the equipment website

The only app on this branch (see `../../CLAUDE.md`). An owner — a person or a company using one
shared app login — signs in with **the same account as the Android app** and sees everything
saved there, drawn as a machine-in-machine tree, plus renewals and analytics.

**Read-only by design.** The app is the only writer, so this site can never disagree with the
phone. Don't add create/edit/move UI here; changes go in the app (and the backend). The one
request that isn't `GET /products` is `POST /files/download`, which only signs a URL for one of
the caller's own invoices.

Next.js 15, Tailwind v4, the same tokens and components as the seller site via `@warraunty/core`.
Dev on **:3001** (`pnpm dev`, or `pnpm dev:owner` from the root).

## Data

- `lib/equipment-data.tsx` — `EquipmentProvider` loads `GET /products` once per session and
  exposes `{ state, roots, flat, reload, reloading }`. The refresh button in the top bar is the
  only reload; there's no polling.
- All tree logic is in `@warraunty/core/equipment` (pure, tested with `node --test`):
  `buildEquipmentTree` drops dangling parents, breaks loops and rolls status up; `byUrgency`
  sorts lapsed first, then soonest lapse; `machinesOf` looks through GROUP levels to the machines
  inside; `renewalBuckets`, `lapsesByMonth`, `coversByVendor`, `summarize`. Put new
  calculations there with a test, not in components.
- A product is a **machine** if it has children or `kind === "GROUP"`. A GROUP holds no
  warranty: it shows the soonest lapse beneath it instead of a status.
- Until the Lambda that keeps `parentId` / `kind` is deployed, the API strips them and every
  product arrives at the top level. `FlatHint` (`components/blocks.tsx`) says so when nothing
  has a parent — keep that until the backend ships.

## Auth (`lib/auth/*`)

Cognito Hosted UI + PKCE against the **app's** public client (no secret), so Google sign-in
lands on the same Cognito user — and the same `USER#<sub>` partition — as the phone. A
different client or a native-password user with the same email would be a different `sub` and
see none of the phone's products.

- `/auth/start?method=google|email&next=…` → sets the PKCE cookie `wo_pkce` (`path=/auth`, 10 min)
  and redirects to Hosted UI. `/auth/callback` checks `state` against it, exchanges the code,
  and sets the refresh token as httpOnly **`wo_rt`** (30 days). Bad or replayed callbacks go to
  `/login?error=expired`. `safeNext()` only accepts same-site paths (`//evil.example` → `/`).
- Access token in memory only (`lib/auth/session.tsx`): refreshed on load via
  `POST /api/auth/refresh`, and `authFetch` retries once after a refresh on 401. The refresh
  route only drops the cookie on `invalid_grant`, so a network blip doesn't sign anyone out.
- **Email + password is not the Hosted UI.** `/login`'s email button goes to `/signin` and
  `/signup`, ordinary forms (`components/password-auth.tsx`) posting to this app's
  `/api/auth/password/{login,signup,confirm,resend}`. Those call the **backend's own**
  `/auth/login`, `/auth/signup`, `/auth/confirm` (the routes the Android app uses), and Cognito's
  public `ResendConfirmationCode` (the backend has no resend route). Error text is mapped once,
  in `lib/auth/password-errors.ts`. Sign-up needs 8+ characters (backend rule). There's no
  password reset on the web yet: the backend's forgot-password routes aren't deployed, so the
  page points people to the app. "Continue with Google" is unchanged and still Hosted UI.
- `wo_m` records how the session in `wo_rt` started (`hosted` / `password`; absent = hosted).
  `/api/auth/refresh` refreshes each the way its own flow does (Hosted UI `/oauth2/token`, or
  backend `/auth/refresh` = `REFRESH_TOKEN_AUTH` like the app), and logout revokes with the
  matching endpoint. Set both cookies only through `setSessionCookies` / `clearSessionCookies`.
- Sign-out revokes the refresh token and clears the cookies. A Google session then goes through
  the Hosted UI logout; an email session goes straight to `/login`.
- **Cookie names must differ from the seller's (`wa_rt`)**: on localhost, cookies are shared
  across ports, so a shared name would let one site's session clobber the other's.
- Middleware only checks that `wo_rt` exists; `AppShell` waits for the session to be confirmed.
  A new protected page goes in `middleware.ts`'s matcher **and** under `app/(app)/`.
- Cognito must list `${OWNER_APP_URL}/auth/callback` as a callback URL and `${OWNER_APP_URL}/login`
  as a sign-out URL (Terraform `cognito_callback_urls` / `cognito_logout_urls`). Until that's
  applied, Hosted UI answers `redirect_mismatch`.

Env (`.env.local`, gitignored; `.env.example` lists the keys): `NEXT_PUBLIC_API_BASE_URL`,
`COGNITO_DOMAIN`, `COGNITO_CLIENT_ID`, `OWNER_APP_URL`. The API URL is **live production**.

## UI

- `components/app-shell.tsx` — sign-in gate + top bar (tabs Equipment / Renewals / Analytics,
  refresh, theme, account). On phones the tabs drop to their own row.
- `equipment-page.tsx` + `equipment-tree.tsx` — each top-level machine is its own card; loose
  products share a "Not inside a machine" card. The right column always answers "when do I have
  to act".
- `item-sheet.tsx` — detail sheet: breadcrumb, facts, open invoice, what's inside, and a pointer
  back to the app for changes.
- `renewals-page.tsx` — lapsed (last year) and lapsing (next 90 days), bucketed, each row with
  its location.
- `analytics-page.tsx` — one leading chart (lapses per month, 12 months, first 3 accented, with
  tooltips and a hidden table), then ranked lists by machine and by vendor. Same visual rules as
  the seller site (one chart leads, sentence case, status = icon + label).

## Demo data

`scripts/seed-demo-equipment.mjs` builds a four-level water treatment plant (15 rows, ids
`demo-*`, dates relative to the run day) for a given Cognito `sub`:

```
node scripts/seed-demo-equipment.mjs --user <sub> > put.json          # DynamoDB batch
node scripts/seed-demo-equipment.mjs --user <sub> --delete > del.json  # removes only demo-* rows
node scripts/seed-demo-equipment.mjs --api                            # GET /products fixture
```

Each element of the printed array is one `batch-write-item --request-items` payload. It writes
straight to DynamoDB (demo rows have no invoices, so the API would refuse them) — this is
production data, so only seed an account whose owner asked for it.

## Commands

```
pnpm dev         # http://localhost:3001
pnpm build       # never while `pnpm dev` is running (see root CLAUDE.md)
pnpm lint
pnpm typecheck
```
