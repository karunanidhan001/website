# WarAunty web — workspace

Two websites that only **display** what the WarAunty Android app saved. The app is the only
writer; the sites read the same backend (`GuaranteeHai2/backend/lambda/index.js`, API Gateway and DynamoDB
table; their ids live only in the gitignored `.env.local` files).

| | Who | Signs in with | Reads |
|---|---|---|---|
| `apps/owner` (:3001) | the owner of the equipment: a person, or a company on one shared app login | Cognito Hosted UI, the app's client (Google works) — same `sub` as the phone | `GET /products`, as a machine-in-machine tree |
| `apps/seller` (:3000) | a manufacturer / seller company | `/enterprise/auth/login` | `/enterprise/*`: customers' registered warranties and claims |
| `apps/admin` (:3002, local only) | the WarAunty team | `/auth/login`, EnterpriseAdmin group | `/enterprise/admin/companies/*`: approves or rejects seller companies |

Each app has its own `CLAUDE.md` — read the one for the app you're changing.

## Layout

```
apps/seller        @warraunty/seller   the enterprise portal
apps/owner         @warraunty/owner    the equipment website
apps/admin         @warraunty/admin    company approvals, runs on this computer only (never deployed)
packages/core      @warraunty/core     shared: tokens, theme, UI primitives, types, API client, tree logic
docs/API_MAP.md    the backend's routes and shapes, for both apps
```

pnpm workspace (`pnpm-workspace.yaml`). From the root:

```
pnpm install
pnpm dev:seller      # http://localhost:3000
pnpm dev:owner       # http://localhost:3001
pnpm dev:admin       # http://localhost:3002
pnpm typecheck | lint | build | test     # run in every package
```

**Never run `pnpm build` in an app while its `pnpm dev` is running** — the build rewrites
`.next/` and the dev server then 500s with `ENOENT … vendor-chunks/…`. Stop dev, build, restart;
if it already happened, delete that app's `.next` and restart.

## `@warraunty/core`

Ships **TypeScript source**, not built JS, through explicit `exports` in its `package.json`
(`./api`, `./claims`, `./equipment`, `./format`, `./theme`, `./types`, `./ui/*`,
`./tokens.css`). Consequences:

- Each app lists `transpilePackages: ["@warraunty/core"]` in `next.config.ts`.
- Each app's `globals.css` imports `@warraunty/core/tokens.css` and adds
  `@source "../../../packages/core/src"` — Tailwind only scans the app itself otherwise, and
  classes used only inside core components never get generated.
- A new module needs an `exports` entry, or apps can't import it.
- Imports inside core are relative (`./format`), never `@/…` — `@/` means the importing app.
- React, radix-ui, lucide-react, `cn` and cva are **peer** dependencies (and dev dependencies for
  core's own typecheck), so there is one React in the tree.
- `pnpm --filter @warraunty/core test` runs `node --test` directly on the `.ts` files (Node's
  built-in type stripping) — keep tested modules free of React and of `@/` imports.

Design tokens, theme and visual rules are documented once, in `apps/seller/CLAUDE.md`; the
owner site uses the same ones.

## Rules that span both apps

- **Production data.** Both `.env.local` files point at the live API. When automating a
  browser, intercept mutating calls instead of letting them through.
- **Session cookies need distinct names** (`wa_rt` seller, `wo_rt` / `wo_pkce` / `wo_m` owner, `wad_rt` admin): on
  localhost, cookies are shared across ports, so two apps using one name sign each other out.
- **Machine in a machine** is two product fields, `parentId` and `kind: "GROUP"` (see
  `docs/API_MAP.md`). Backend rules: no loops, max 4 levels, absent key = keep stored value,
  deleting a machine lifts its parts one level. The seller's mirror copy never carries them.
- API Gateway routes are explicit — a new Lambda route needs a Terraform `protected_routes`
  entry. CORS allows no PATCH; use the POST variants from the browser.
