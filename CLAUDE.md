# CLAUDE.md — cqrs-demo

**cqrs-demo** is a small demo app for experimenting with the
[Emmett](https://github.com/event-driven-io/emmett) event-sourcing / CQRS library. It models
**watertaxi bookings** in Rotterdam. The architecture and tech stack are lifted from the **Ludus**
monorepo (`../Ludus`), trimmed to **two apps** and **no authentication**.

> **Emmett is not wired in yet.** The booking write path is currently plain Prisma CRUD. It is
> deliberately structured so it can later be replaced by Emmett command handlers + projections
> without touching the admin UI or the API surface.

## Apps

- **`apps/api`** — the shared backend: Hono + oRPC + Prisma 7 + PostgreSQL. Owns the data model and
  the typed RPC surface.
- **`apps/admin`** — the operator web interface: TanStack Start + shadcn/ui (base-ui) + Tailwind v4.
  Lists, creates, and edits taxi bookings. **No login** — it's a demo.

There is **no mobile app** and **no auth** (no better-auth, no user/session tables).

## Toolchain requirements

- **Bun** `1.3.x` — package manager, workspace tool, dev runner.
- **Node.js 24 (LTS)** — pinned via Volta (`"volta": { "node": "24.17.0" }` in root `package.json`).
  Required: **Prisma 7 refuses to install/run on odd-numbered Node majors** (e.g. 23). Volta
  auto-selects the pinned version inside this repo.
- **Bun hoisted linker** — `bunfig.toml` sets `[install] linker = "hoisted"` so TanStack Start's
  `nitro` (an npm alias of `nitro-nightly`) resolves its real-name self-imports.
- **PostgreSQL** — local install on :5432 (no Docker). Create the db once: `createdb cqrs_demo`.
  Set `DATABASE_URL` in `apps/api/.env`. Postgres is also the natural backing store for Emmett later.

## Architecture & layout

```
cqrs-demo/
├── apps/
│   ├── api/        # Hono + oRPC + Prisma 7 (+ Emmett later). Owns the data model & API.
│   │   ├── prisma/schema.prisma   # City + TaxiBooking models
│   │   ├── prisma/cities.ts        # seed data (Rotterdam jetties)
│   │   ├── prisma/seed.ts          # idempotent city upsert
│   │   ├── prisma.config.ts        # Prisma 7 config (connection URL, migrations path)
│   │   └── src/{index.ts, orpc/base.ts, router/index.ts, lib/prisma.ts, generated/prisma/}
│   └── admin/      # Operator web UI: TanStack Start. oRPC client + TanStack Query + shadcn/ui.
├── packages/       # (empty for now) shared code only, kept thin by design.
├── package.json    # workspace root: "workspaces": ["apps/*", "packages/*"]
├── bunfig.toml · tsconfig.base.json · biome.json
└── CLAUDE.md
```

- **Package scope:** `@cqrs-demo/*` — `@cqrs-demo/api`, `@cqrs-demo/admin`.
- **Type flow:** admin depends on `@cqrs-demo/api` **only to import the `AppRouter` type**
  (`import type { AppRouter } from '@cqrs-demo/api/router'`). Type-only, erased at build — no API
  code is bundled into the client. **Never duplicate request/response types** in the admin app.
- **Runtime vs tooling:** Bun is the tooling; the API **runs on Node.js** via `tsx` (Hono is
  runtime-agnostic).

## Tech stack

| Layer | Choice |
|-------|--------|
| Monorepo / package manager | Bun workspaces (hoisted linker) |
| Backend framework | Hono (on Node.js, run via tsx) |
| API / RPC | oRPC (`@orpc/server`, `@orpc/client`, `@orpc/tanstack-query`) |
| Data fetching (admin) | oRPC client + TanStack Query |
| ORM / DB | Prisma 7 + PostgreSQL (`@prisma/adapter-pg` driver adapter) |
| Validation | Zod v4 (at oRPC procedure boundaries) |
| Admin web interface | TanStack Start (Vite, React 19, Tailwind v4) |
| UI components | shadcn/ui on `@base-ui/react` (style `base-nova`) |
| Event sourcing / CQRS | Emmett — **TODO, added later** |
| Language | TypeScript (strict) |
| Auth | none (demo) |
| Lint / format | Biome |

## Data model

- **`City`** — a watertaxi jetty (`id`, `name`, `jettyNumber`, `zone`, `latitude`, `longitude`).
  Ids are **explicit** (from the source data, e.g. 5, 6, 8, …) — not autoincrement. Seeded from
  `apps/api/prisma/cities.ts` via `db:seed`.
- **`TaxiBooking`** — `name`, `pax`, `dateTime`, plus two relations to `City`: `startLocation`
  (`startLocationId`) and `destination` (`destinationId`). `createdAt`/`updatedAt` are Prisma
  defaults (`@default(now())` / `@updatedAt`).

## API & data flow

- oRPC router: `apps/api/src/router/index.ts`; the single public base builder is in
  `apps/api/src/orpc/base.ts` (`pub`). No auth middleware.
- Procedures (all public, Zod-validated):
  - `health`
  - `cities.list`
  - `bookings.list` (paginated → `{ items, total, page, pageSize }`), `bookings.get`,
    `bookings.create`, `bookings.update`, `bookings.delete`
- Server entry: `apps/api/src/index.ts` (Hono). Routes: `/rpc/*` (oRPC handler) and `/` (health
  text). CORS allows `TRUSTED_ORIGINS`. Listens on `PORT` (default **3101**).
- Admin builds a typed oRPC client + TanStack Query utils in `apps/admin/src/lib/orpc.ts`
  (`orpc.bookings.list.queryOptions(...)`, `orpc.bookings.create.mutationOptions(...)`, etc.).
- Validate inputs with **Zod** at procedure boundaries.

## Database (Prisma 7 specifics)

- Generator is the new **`prisma-client`** (not `prisma-client-js`): it emits a TS client to
  `apps/api/src/generated/prisma` (gitignored). Import `PrismaClient` from there
  (`src/lib/prisma.ts`), **not** `@prisma/client`.
- The schema datasource has **no `url`**. The connection URL lives in `apps/api/prisma.config.ts`
  (read by the CLI/Migrate) and is passed to `PrismaClient` via the **`@prisma/adapter-pg`** driver
  adapter at runtime (no native engine binary).
- Run `db:generate` after editing `schema.prisma`. Migrations: `db:migrate` locally, `db:deploy`
  in CI.

## Commands

```bash
createdb cqrs_demo                          # one-time: create the local Postgres database
bun install                                 # install all workspace deps
bun run dev                                 # API (:3101) + admin (:3100) together

bun --filter @cqrs-demo/api dev             # API dev server only (tsx watch, :3101)
bun --filter @cqrs-demo/admin dev           # admin web dev server only (Vite, :3100)

bun --filter @cqrs-demo/api db:migrate      # prisma migrate dev
bun --filter @cqrs-demo/api db:generate     # regenerate Prisma client (after schema changes)
bun --filter @cqrs-demo/api db:seed         # seed cities (idempotent upsert)
bun --filter @cqrs-demo/api db:studio       # Prisma Studio

bun run typecheck                           # tsc --noEmit across api + admin
bun run check / check:write                 # Biome lint+format (whole repo)
bun --filter @cqrs-demo/admin generate-routes  # regenerate routeTree.gen.ts (usually automatic)
```

## Environment & config

- Each app has its own `.env` (gitignored); commit `.env.example`.
- `apps/api`: `DATABASE_URL`, `TRUSTED_ORIGINS`, `PORT`. Loaded via `dotenv`
  (server entry + `prisma.config.ts`).
- `apps/admin`: `VITE_API_URL` (defaults to `http://localhost:3101`).

## Conventions

- TypeScript `strict`. `apps/api` extends `tsconfig.base.json`; the admin app keeps its TanStack
  Start tsconfig (`@/*` and `#/*` → `./src/*`).
- Don't duplicate API types — infer from `@cqrs-demo/api` (`AppRouter`).
- Keep `packages/` thin: add code only when genuinely shared across apps.
- Styling: Tailwind v4 (theme via CSS variables in `apps/admin/src/styles.css`, no
  `tailwind.config`). shadcn components live in `src/components/ui` and are **ignored by Biome**.
- Lint/format with **Biome** — one config at the repo root (`biome.json`). Generated files
  (`*.gen.ts`, `generated/`, `components/ui`, `*.css`) are ignored.

## TODO — adding Emmett

- Introduce an event store (Emmett's PostgreSQL event store) alongside Prisma.
- Replace `bookings.create` / `bookings.update` handlers with Emmett command handlers that append
  events; build a read-model projection that the `bookings.list` / `bookings.get` queries read from
  (the current Prisma tables can serve as the read model).
- Keep the oRPC procedure signatures stable so the admin UI is unaffected.
