# apps/seller — WarAunty seller portal

The enterprise (seller) portal, one of the two apps in this workspace — see `../../CLAUDE.md`
for the workspace layout and what lives in `@warraunty/core`. Next.js 15 (App Router) +
TypeScript (strict) + Tailwind v4 + shadcn/ui (radix-nova style), pnpm. Light by default with a
dark mode (see Design tokens).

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
- `next.config.ts` holds `transpilePackages: ["@warraunty/core"]` (core ships TypeScript
  source) and the static security headers (see Security). Don't add Next 16-only options
  (`cacheComponents`, `partialPrefetching`, the turbopack CSS loader rule): they build but
  warn or fail on Next 15.

## Design tokens

**Light mode is the Android app's palette** (`GuaranteeHai2/app/src/main/res/values/colors.xml`):
deep teal **#104442** on a warm near-white canvas **#FBFAF6**, white cards, the app's status
colours. Where an app value fails a web job, the token is the nearest passing step and says so
inline in `tokens.css`. If the app's palette changes, change the light tokens to match. Dark
mode is still the earlier forest-green set (cream ink, green lifted to **#57A880**); the app has
no dark palette of its own yet.

Both modes live in `packages/core/src/styles/tokens.css` (shared with the owner site; this
app's `app/globals.css` only imports it): `:root` holds light, `.dark` overrides only what
changes. Everything else (shadcn tokens, sidebar, charts) derives via `var()`, so it follows both.

| Token | Light | Dark | Utility |
|---|---|---|---|
| Background | `#FBFAF6` (app canvas) | `#101613` | `bg-background` |
| Surface (sidebar) | `#F6F2E9` | `#0C110F` | `bg-surface` |
| Surface variant (raised/input) | `#EEF2F0` | `#202B25` | `bg-surface-variant` |
| Card | `#FFFFFF` | `#161E1A` | `bg-card` |
| Border (hairline) | `#E6E4DB` | cream @ 10% | `border-border` |
| Primary / accent | `#104442` (app teal) | `#57A880` | `bg-primary` / `text-primary` |
| Primary foreground | `#FFFFFF` | `#101613` | `text-primary-foreground` |
| Success | `#1F745D` | `#57A880` | `text-success` |
| Warning | `#986000` | `#FBBF24` | `text-warning` |
| Danger | `#A6554B` | `#F2696D` | `text-danger` |
| Primary text | `#1F1F1F` | `#F0EAD8` | `text-foreground` |
| Secondary text | `#5C625E` | `#A8B1A9` | `text-text-secondary` |
| Muted text / meta | `#6B716D` (app secondary) | `#86918A` | `text-text-muted` |

Three text roles only — don't add a fourth. One accent, used on the primary action, the
selection and the single lead figure. Always use `text-primary-foreground` on an accent fill:
white on the light teal is 10.9:1, but the dark-mode accent needs dark ink (#101613 on #57A880
is 6.4:1).

Radius: `rounded-card` (14px), `rounded-button` (10px), `rounded-input` (10px),
`rounded-dialog` (16px), `rounded-sheet` (18px). Nothing is a pill.

Chart fills, each with the ink that clears 4.5:1 printed inside it — use
`bg-viz-good` + `text-viz-good-ink` as a pair, never mix modes by hand:

| | Light | Dark |
|---|---|---|
| `viz-good` | `#1F745D` (white ink) | `#57A880` (dark ink) |
| `viz-warning` | `#BF8210` (dark ink) | `#FBBF24` (dark ink) |
| `viz-critical` | `#943F36` (white ink) | `#E5484D` (dark ink) |
| `viz-neutral` | `#879090` (dark ink) | `#616B64` (cream ink) |

Light fills: every fill is at least 3:1 on the white card, and every adjacent pair is OKLab
dE >= 17 under simulated protanopia and deuteranopia (>= 20 with full colour vision). The app's
own amber `#F4B638` is only 1.8:1 on white, so the warning fill is the nearest amber that
passes; the critical fill is the app's brick, deepened for separation. The dark set was
validated earlier with the dataviz skill's `validate_palette.js` (dE 16.1, protan). Re-check
**both surfaces** if either palette changes.

`--row-highlight` is the top highlight on an active row — it darkens on light and lightens on
dark, so never hardcode `rgb(255 255 255 / x)` for it.

Motion: one easing curve (`cubic-bezier(0.22, 1, 0.36, 1)`), 150ms default, both Tailwind theme
defaults. Name what you transition; never `transition-all`, never width/height/top/left.

Use `.nums` (tabular figures) on every number that can change.

## Type

One family, **Archivo** (variable, with its width axis), loaded in each app's `app/layout.tsx`
via `next/font` as `--font-archivo`. Two widths, two jobs: **semi-condensed (75%)** is the voice
of an equipment rating plate and is used for titles, lead sentences, figures and serial plates;
**normal width** for everything read at length. Don't add a second family or a mono face.

Scale (classic ladder): 12 meta, 14 body, 16 section titles, 21 lead, 36 page title. The
condensed roles are utilities in `packages/core/src/styles/tokens.css`:

| Utility | Use |
|---|---|
| `type-title` | the page `h1` (28px on phones, 36px from `sm`) |
| `type-lead` | the owner site's opening sentence under the title (19/21px) |
| `type-figure` | big numbers: stat tiles, chart value labels (set the size alongside) |
| `type-plate` | serials and references (via `SerialTag`) |

Copy rules from the frontend-design review: no meta strings joined with middle dots (write a
comma or a sentence), no monospace for small labels, no single word picked out in a different
colour or weight inside a sentence, sentence case. On the owner site, pages open with a sentence
that names what needs doing (`AttentionSentence`), not a row of stat tiles.

## Theming

- `@warraunty/core/theme` — hand-rolled, no dependency. `ThemeProvider` wraps the app in
  `app/layout.tsx`; `THEME_SCRIPT` is inlined in `<head>` and sets the `dark` class **before
  first paint**, so there is no flash. `<html>` carries `suppressHydrationWarning` because that
  script mutates it before React hydrates.
- Choice is `light | dark | system`, stored in `localStorage` under `wa-theme`, and `system`
  follows `prefers-color-scheme` live.
- `@warraunty/core/ui/theme-toggle` is the control: in the topbar for portal pages, and
  top-right on the auth screens (which render outside the portal layout).
- The provider starts as `system` on both server and first client render and reconciles in an
  effect — don't read `localStorage` during render or hydration will mismatch.

## Visual direction

Set with the unslop skill (Damir Sokolovsky, [@heydamir](https://x.com/heydamir), CC BY 4.0).
Keep new UI inside it:

- **Product** — warranty and guarantee records for Indian manufacturers, run by support and ops
  teams all day.
- **Character** — exact, durable, unhurried.
- **World** — the paperwork of ownership: the serial plate, the stamped warranty card, the
  service counter ledger.
- **Moments** — the claims-per-month chart is the one thing that leads the screen; the warranty
  coverage bar is second.
- **Signature** — serials and claim references are set as small condensed plates (`SerialTag`,
  `@warraunty/core/ui/serial-tag`) and nothing else in the UI is.

Rules that fall out of it: surfaces stay neutral and the accent stays rare; one chart leads and
anything else showing data is smaller and different in kind (a ranked list, not a second chart);
stat cards are a label, a figure and a comparison — no icons, sparklines or mini bars; status is
a coloured icon plus a label in a text role, never a tinted pill per row; sentence case
everywhere, no uppercase tracked labels, no greeting headlines, no trailing periods on short
strings.

## App shell

- `app/(portal)/layout.tsx` — collapsible sidebar (`components/portal/sidebar.tsx`, client
  component, local `useState` only — no persisted collapse state yet; hidden below `md`, where
  `components/portal/mobile-nav.tsx` renders the same `SidebarNav` rows in a sheet behind the
  topbar's menu button — add nav UI to `SidebarNav` so both get it) + topbar
  (`components/portal/topbar.tsx`: global search via cmdk `CommandDialog`
  (`components/portal/global-search.tsx`, ⌘K/Ctrl+K), notifications bell placeholder, company
  dropdown menu placeholder).
- Nav items are defined once in `lib/nav.ts` (`NAV_ITEMS`) — add new portal routes there, not
  by hand-editing the sidebar.
- `/dashboard` and `/customers` are real; every other route under `app/(portal)/*` is still a placeholder rendering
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
- Shared helpers, all in `@warraunty/core`: `format` (en-IN numbers, INR lakh/crore compact,
  dates), `claims` (claim status → group, mirroring the Lambda's `CLAIM_STATUS_GROUPS`),
  `ui/status-badge` (`ClaimStatusBadge`, `WarrantyStatusBadge` — icon + label, never color
  alone). Reuse these on the Claims/Assets pages.

## Customer lookup (`/customers`)

The core workflow: a verified (ACTIVE) company types a customer's **email** and sees every
warranty and claim that customer holds **with them**.

- `components/customers/customer-lookup.tsx` (client) fans out to
  `GET /enterprise/products|claims|customers?q=<email>&pageSize=100` with `Promise.allSettled`.
  Products and claims are the record itself — if either fails the page shows an error rather
  than a partial answer. The derived-customer call is optional (it only supplies name/phone).
- **The backend `q` is a loose substring match across every field of every record**, so it
  returns rows belonging to other customers whose records merely *contain* the string (a
  referral note, a lookalike address like `...@example.com.np`). `lib/customer-lookup.ts`
  re-filters everything on an **exact, case-insensitive `customerEmail` match** before anything
  renders. Never drop that filter — it is what stops one customer's records appearing under
  another's. Company-level isolation is already inherent: products and claims are queried from
  the company's own DynamoDB partition, so a company can never see another company's warranties.
- `buildCustomerRecord()` is pure and holds all the aggregation (counts, sorting, best-known
  name/phone). Warranties sort soonest-expiry first; claims sort most-recently-updated first.
  It returns `null` when the customer has no records, which drives the "no records" state.
- `?email=` in the URL runs the lookup on arrival and is rewritten on each search, so a lookup
  is bookmarkable and can be handed to a colleague. The page needs a `Suspense` boundary
  (`useSearchParams`) to stay static.
- Known limit: `pageSize=100`, so a customer with more than 100 registered assets would be
  truncated. Add paging here before that is realistic.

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
- Add any new top-level protected route to **three** places: `middleware.ts`'s `PROTECTED` list, the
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

## Security (threat model and controls)

Assets: company sessions (30-day Cognito refresh token in `wa_rt`, access token in memory),
customers' PII and claims, and the company's ability to act on them. Threats: phishing links,
other sites in the same browser (and other localhost ports in dev), injected script, Host-header
tricks, and stolen cookies.

| Control | Where |
|---|---|
| Host allowlist from `ALLOWED_HOSTS` (dev default `localhost:3000`, `127.0.0.1:3000`); **unset in production = every request refused (421)** | `middleware.ts`, `lib/security.ts` |
| CSP with a per-request nonce: `strict-dynamic`, `connect-src` = self + the API origin, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`; `'unsafe-eval'` + HMR socket only in dev, `upgrade-insecure-requests` only in prod | `middleware.ts`, nonce on the theme script in `app/layout.tsx` |
| `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, COOP, `Permissions-Policy`, no `X-Powered-By`; **HSTS in production only** | `next.config.ts` |
| CSRF on `/api/*` POSTs: foreign `Origin` → 403, non-JSON → 415. Client calls send JSON (`auth-context.tsx`) | `middleware.ts` |
| Cookie `httpOnly`, `Secure` (always; browsers allow it on http://localhost), `SameSite=Lax` (Strict would sign people out when they follow an email link in) | `lib/auth/cookies.ts` |
| Login returns an allowlist of fields: access token yes, refresh token (cookie only) and ID token no | `app/api/auth/login` |
| Fixed error messages (raw backend text goes to the server log). "User is not confirmed." is kept on purpose: `lib/auth/errors.ts` routes on it | `lib/auth/backend.ts` `authFailure` |
| Refresh clears the cookie only on a 4xx; outages don't sign people out | `app/api/auth/refresh` |
| Sign-out **revokes** the refresh token in Cognito (`RevokeToken`, needs `COGNITO_CLIENT_ID`) | `app/api/auth/logout` |
| `?next=` after sign-in is same-site only (`//evil.example` rejected) | `lib/safe-next.ts` |
| Bodies ≤ 8 KB JSON objects, email/password length caps, 10 s timeouts, no redirects on server-side fetches | `lib/security.ts`, `lib/auth/backend.ts` |

**Not in this site, on purpose: rate limiting.** The browser calls the API directly, so anyone can
call `/enterprise/auth/login` without this site, and an in-memory limiter on a hosted (serverless /
multi-instance) Next app would not hold anyway. The limit belongs at API Gateway (route throttling
on the auth routes, or AWS WAF rate rules), with Cognito's own lockout behind it. As of 2026-12-07
the `$default` stage has **no throttling**, **no WAF**, and CORS `AllowOrigins: *`.

Before deploying: set `ALLOWED_HOSTS` and `COGNITO_CLIENT_ID`; serve over HTTPS only.
Dependency audit and deferrals: see `apps/admin/CLAUDE.md` (same lockfile).

## API client

- `@warraunty/core/types` — TypeScript types mirrored from `docs/API_MAP.md` (workspace root). Keep both in sync with
  `GuaranteeHai2/backend/lambda/index.js` when the enterprise API surface changes; the map doc
  is the human-readable source, this file is the importable source.
- `@warraunty/core/api`:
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

- `apps/seller/.env.local` (gitignored) points `NEXT_PUBLIC_API_BASE_URL` at the **live production**
  API (`API_BASE_URL` in `GuaranteeHai2/gradle.properties`). Anything done in the portal
  changes real data. When automating the browser, intercept mutating calls (signup, confirm,
  claim actions) rather than letting them hit production.
- API Gateway CORS: `access-control-allow-origin: *`, methods `DELETE,GET,OPTIONS,POST,PUT` —
  **no PATCH**. Use the POST variants (e.g. `POST /enterprise/profile`) from the browser.

## Commands

**Never run `pnpm build` while `pnpm dev` is running** — the build rewrites `.next/` and the dev
server then 500s with `ENOENT ... vendor-chunks/...`. Stop dev, build, restart dev; if it has
already happened, `rm -rf .next` and restart.

Run from this directory, or from the workspace root as `pnpm dev:seller`.

```
node scripts/approve-company.mjs   # approve/reject PENDING_APPROVAL companies (prod; needs a WarAunty admin login, no AWS CLI)
pnpm dev         # http://localhost:3000, redirects "/" -> /dashboard
pnpm build
pnpm lint
pnpm typecheck   # tsc --noEmit
```
