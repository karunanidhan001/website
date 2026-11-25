# web — WarAunty enterprise portal

Next.js 15 (App Router) + TypeScript (strict) + Tailwind v4 + shadcn/ui (radix-nova style),
pnpm. Dark-first, no light theme is implemented.

## Stack notes

- **Next.js**: pinned to `^15.5.4` (not 16 — `create-next-app@latest` currently scaffolds 16;
  if you re-scaffold anything, re-pin `next` and `eslint-config-next` back to `^15.5.x` in
  `package.json` and re-run `pnpm install`).
- **shadcn/ui**: initialized with the `radix-nova` preset (`components.json`). This CLI
  generation is newer than the classic shadcn convention — components import `cn` from the
  `cn` package (not a local `lib/utils.ts` definition) and `Slot`/other primitives from the
  `radix-ui` meta-package, not individual `@radix-ui/react-*` imports. Follow that convention
  when adding new components by hand instead of mixing it with the older pattern.
- **ESLint**: flat config via `FlatCompat` + `next/core-web-vitals` + `next/typescript`
  (`eslint.config.mjs`). The installed `eslint-config-next` version does not export flat
  configs directly — don't revert to `import nextVitals from "eslint-config-next/core-web-vitals"`
  without the FlatCompat wrapper, it breaks lint.
- `next.config.ts` must stay minimal (`{}`). Next 16-only options (`cacheComponents`,
  `partialPrefetching`, the turbopack CSS loader rule) will build but warn/fail on Next 15.

## Design tokens

Source of truth: `../GuaranteeHai2/WarAunty_Design_System.md` (also check for an updated copy
if branding changes). Hex values are wired into `app/globals.css` as CSS variables inside
`:root`, then aliased through `@theme inline` into Tailwind utilities:

| Token | Hex | Tailwind utility |
|---|---|---|
| Background | `#0B1020` | `bg-background` |
| Surface | `#171B2E` | `bg-surface` |
| Surface variant | `#24283B` | `bg-surface-variant` |
| Card | `#1F2435` | `bg-card` |
| Border/divider | `#2E3345` | `border-border` |
| Primary | `#7C3AED` | `bg-primary` / `text-primary` |
| Primary secondary | `#A855F7` | `bg-primary-secondary` |
| Success | `#22C55E` | `bg-success` / `text-success` |
| Warning | `#F59E0B` | `bg-warning` / `text-warning` |
| Danger | `#EF4444` | `bg-danger` / `text-danger` (also mapped to shadcn's `destructive`) |
| Primary text | `#FFFFFF` | `text-text` / `text-foreground` |
| Secondary text | `#BFC3D6` | `text-muted-foreground` (or `text-text-secondary`) |
| Muted background | `#323850` (one step above surface variant) | `bg-muted` — shadcn's convention; **not** a text color |

Gradient: `.bg-gradient-primary` utility (135deg, primary → primary-secondary).

Radius scale (design system's dp values, converted to rem): `rounded-card` (20px),
`rounded-button` (18px), `rounded-input` (16px), `rounded-dialog` (22px), `rounded-sheet` (28px).

When the palette changes, edit only the hex values in the `:root` block at the top of
`app/globals.css` — everything else (shadcn tokens, sidebar tokens, chart tokens) derives from
those via `var()`, so it propagates automatically.

Chart-only status fills: `bg-viz-good` / `bg-viz-warning` / `bg-viz-critical` / `bg-viz-neutral`.
Use these for chart marks (segmented bars etc.), **not** the brand success/warning — those two
fail colorblind separation next to each other on `bg-card`. Badges and text keep using
`success`/`warning`/`danger`. Validated with the dataviz skill's `validate_palette.js` against
`#1F2435`; re-run it if either palette changes.

## App shell

- `app/(portal)/layout.tsx` — collapsible sidebar (`components/portal/sidebar.tsx`, client
  component, local `useState` only — no persisted collapse state yet) + topbar
  (`components/portal/topbar.tsx`: global search via cmdk `CommandDialog`
  (`components/portal/global-search.tsx`, ⌘K/Ctrl+K), notifications bell placeholder, company
  dropdown menu placeholder).
- Nav items are defined once in `lib/nav.ts` (`NAV_ITEMS`) — add new portal routes there, not
  by hand-editing the sidebar.
- Every route under `app/(portal)/*` is currently a placeholder rendering
  `components/portal/page-placeholder.tsx`. Replace the placeholder body per page as real
  data/UI lands; keep using the same route segment names (`assets`, `import`, `claims`,
  `customers`, `renewals`, `analytics`, `audit-log`, `team`, `settings`).
- `(portal)/layout.tsx` is wrapped in `components/portal/portal-gate.tsx`, which blocks on
  `useAuth().status` and bounces to `/login` client-side if the session turns out to be invalid
  (see Auth section below for why this exists alongside middleware).
- `Topbar` reads `enterpriseProfile` from `useAuth()` and wires "Sign out" to `logout()`.

## Dashboard (`/dashboard`)

- `components/dashboard/dashboard-view.tsx` (client) loads `GET /enterprise/dashboard` and
  `GET /enterprise/analytics` in parallel via `authFetch`. Analytics is optional: if it fails,
  only the trend + "most claimed products" panels show an "unavailable" note. A `403` from the
  dashboard call means the company isn't ACTIVE any more → links to `/enterprise/status`.
- Charts are plain divs (no chart library): `ClaimsTrend` (columns), `WarrantyHealth` (tall
  segmented bar), `RankedBars` (horizontal bars, reusable). Each has a visually hidden `<table>`
  carrying the same data for screen readers — keep that when adding charts.
- Shared helpers: `lib/format.ts` (en-IN numbers, INR lakh/crore compact, dates),
  `lib/claims.ts` (claim status → group, mirroring the Lambda's `CLAIM_STATUS_GROUPS`),
  `components/portal/status-badge.tsx` (`ClaimStatusBadge`, `WarrantyStatusBadge` — icon + label,
  never color alone). Reuse these on the Claims/Assets pages.

## Auth

Mirrors the Android app's `EnterpriseLoginActivity` / `EnterpriseStatusActivity` flow, adapted
to: access token in memory only, refresh token in an httpOnly cookie, exchanged via a Next.js
route handler (the Android app instead persists both tokens in plain `SharedPreferences` and
refreshes directly against Cognito — don't follow that part).

- **Login**: `components/auth/login-form.tsx` → `useAuth().login()` → `POST /api/auth/login`
  (`app/api/auth/login/route.ts`) → proxies to backend `/enterprise/auth/login`, strips
  `refreshToken` out of the JSON before it reaches the browser, sets it as an httpOnly cookie
  (`lib/auth/cookies.ts`, name `wa_rt`, `path: "/"` — must stay `"/"` or middleware can't see it
  on portal routes). The access token + `enterpriseProfile` go to the client and into
  `AuthProvider`'s in-memory state.
- **Routing after login**: per spec, the login form does *not* trust the login response's status
  fields — it explicitly calls `GET /enterprise/me` right after and routes off that
  (`accessAllowed || approvalStatus === "ACTIVE"` → `/dashboard`, else → `/enterprise/status`).
  This also lets the backend's self-healing reconciliation (see `getEnterpriseMe` in the Lambda)
  run before routing.
- **Status page**: `components/auth/enterprise-status-view.tsx` is the one page for
  EMAIL_PENDING / PENDING_APPROVAL / REJECTED / SUSPENDED, switching copy by `approvalStatus`
  (mirrors Android's single `EnterpriseStatusActivity` rather than separate screens per status).
  Shows the rejection reason when present, has a manual "Check status" refresh and "Sign out",
  and self-redirects to `/dashboard` if a refresh reveals the account became `ACTIVE`.
- **Refresh**: `lib/auth/auth-context.tsx`'s `AuthProvider` schedules a proactive refresh ~60s
  before the access token's decoded `exp` (`lib/auth/jwt.ts` — decode only, no verification
  happens client-side), and `authFetch()` does a reactive single-retry refresh on any `401`. Both
  paths call `POST /api/auth/refresh` (reads the `wa_rt` cookie server-side, calls the backend's
  shared `/auth/refresh`, returns a fresh `accessToken`). If refresh fails, the cookie is cleared
  and the user is logged out.
- **Why two layers of protection**: `middleware.ts` can only check whether the `wa_rt` cookie is
  *present* (access tokens are memory-only, so there's nothing else to check pre-render) — it
  can't tell if the refresh token is still valid. `PortalGate` catches the case where the cookie
  exists but is expired/revoked, by waiting for `AuthProvider`'s mount-time silent-refresh attempt
  to resolve before rendering portal content.
- Add any new top-level protected route to **three** places: `middleware.ts`'s `matcher`, the
  `(portal)` route group (gets `PortalGate` for free), and `lib/nav.ts` if it belongs in the
  sidebar.
- `lib/auth/errors.ts` classifies login failures into the same taxonomy the Android app uses
  (`AuthException`: invalid credentials / not confirmed / too many requests / network / server) —
  extend this rather than inventing new error shapes if new auth-adjacent flows are added.
- **Signup**: `/signup` (`components/auth/signup-form.tsx`) → `POST /enterprise/auth/signup`
  called straight from the browser (public, CORS-enabled, returns no tokens — no route handler
  needed). Then the same component switches to the code step (`verify-email-form.tsx` →
  `POST /enterprise/auth/confirm`) and, on success, signs in with the password still held in
  memory and routes like login does (normally to the status page, PENDING_APPROVAL).
  `/signup/verify?email=` is the standalone version (no password available → sends to
  `/login?verified=1&email=`); linked from login's NOT_CONFIRMED error and the EMAIL_PENDING
  status page. Error copy: `lib/auth/signup.ts`.
- **No "resend code" endpoint exists in the backend.** An expired code currently dead-ends at
  "contact support" — add a Lambda route (Cognito `ResendConfirmationCode`) before launch.
- Client-side signup validation is stricter than the backend's (15-char GSTIN pattern, 10-digit
  phone vs the Lambda's >=10 / >=7 chars) — intentional, Indian companies only.

## API client

- `lib/types.ts` — TypeScript types mirrored from `docs/API_MAP.md`. Keep both in sync with
  `GuaranteeHai2/backend/lambda/index.js` when the enterprise API surface changes; the map doc
  is the human-readable source, this file is the importable source.
- `lib/api.ts`:
  - `apiRequest<T>()` / `api.get|post|put|patch|delete` — fetch wrapper reading
    `NEXT_PUBLIC_API_BASE_URL`, throws `ApiError` (`status`, `code?`, `details?`) on non-2xx.
  - `normalizeListResponse<T>()` — the backend returns two different paginated-list shapes
    depending on which handler produced them (some include `total`, some don't — see
    "Notes for frontend implementation" in `docs/API_MAP.md`). Always pass raw list responses
    through this before using them, so calling code never has to branch on `total` presence.
  - `apiRequest` itself is session-agnostic (`accessToken` is an optional per-call param). In
    components, call the API through `useAuth().authFetch()`, which attaches the in-memory
    access token and retries once after a refresh on `401`.
  - `apiRequest` always prefixes `NEXT_PUBLIC_API_BASE_URL` — never use it for this app's own
    `/api/*` route handlers (use plain `fetch`), or the call goes to the Lambda instead.
- shadcn `CommandDialog` (radix-nova generation) does **not** wrap children in `<Command>` —
  wrap them yourself or `CommandInput` crashes ("reading 'subscribe'").

## Backend / environment notes

- `web/.env.local` (gitignored) points `NEXT_PUBLIC_API_BASE_URL` at the **live production**
  API (`API_BASE_URL` in `GuaranteeHai2/gradle.properties`). Anything done in the portal
  changes real data. When automating the browser, intercept mutating calls (signup, confirm,
  claim actions) rather than letting them hit production.
- API Gateway CORS: `access-control-allow-origin: *`, methods `DELETE,GET,OPTIONS,POST,PUT` —
  **no PATCH**. Use the POST variants (e.g. `POST /enterprise/profile`) from the browser.

## Commands

```
node scripts/approve-company.mjs   # approve/reject PENDING_APPROVAL companies (prod; needs a WarAunty admin login, no AWS CLI)
pnpm dev         # http://localhost:3000, redirects "/" -> /dashboard
pnpm build
pnpm lint
pnpm typecheck   # tsc --noEmit
```
