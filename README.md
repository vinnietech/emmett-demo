# cqrs-demo

A small demo app for experimenting with the [Emmett](https://github.com/event-driven-io/emmett)
event-sourcing / CQRS library. It models **watertaxi bookings** in Rotterdam.

The point of the repo is a **CRUD-vs-CQRS comparison**: the booking write path exists in two
flavours with an **identical API surface and admin UI**, so the same [k6 load test](loadtest/) runs
unchanged against either and the results can be diffed.

- **Plain CRUD** — the booking write path is straight Prisma CRUD.
- **Event-sourced (`cqrs` branch)** — writes go through Emmett (events + an inline projection into
  the read table). Reads stay plain flat-table queries. See
  [CLAUDE.md → CQRS / event sourcing](CLAUDE.md#cqrs--event-sourcing-cqrs-branch) for the design.

## Apps

| App | Path | Stack | Port |
|-----|------|-------|------|
| **API** (shared backend) | `apps/api` | Hono + oRPC + Prisma 7 + PostgreSQL (+ Emmett on `cqrs`) | `3101` |
| **Admin** (operator web UI) | `apps/admin` | TanStack Start + React 19 + shadcn/ui + Tailwind v4 | `3100` |

There is **no mobile app** and **no auth** — it's a demo. The admin lists, creates, and edits taxi
bookings; the API owns the data model and the typed oRPC surface.

## Tech stack

| Layer | Choice |
|-------|--------|
| Monorepo / package manager | Bun workspaces (hoisted linker) |
| Backend | Hono (on Node.js via `tsx`) |
| API / RPC | oRPC + Zod v4, consumed with TanStack Query |
| ORM / DB | Prisma 7 + PostgreSQL (`@prisma/adapter-pg` driver adapter) |
| Admin UI | TanStack Start (Vite, React 19, Tailwind v4) |
| Event sourcing / CQRS | Emmett (`@event-driven-io/emmett` + `-postgresql`) — on the `cqrs` branch |
| Lint / format | Biome |
| Language | TypeScript (strict) |

The admin imports **only the `AppRouter` type** from the API (`@cqrs-demo/api/router`) — type-only,
erased at build. Request/response types are never duplicated.

## Prerequisites

- **Bun** `1.3.x` — package manager / workspace tool / dev runner.
- **Node.js 24 (LTS)** — pinned via Volta (`volta.node` in `package.json`). Prisma 7 refuses to run
  on odd-numbered Node majors, so the pin matters. Inside the repo Volta auto-selects it.
- **PostgreSQL** on `:5432` (local install, no Docker).
- **k6** (`brew install k6`) — only needed to run the load test.

## Getting started

```bash
createdb cqrs_demo                              # one-time: create the local Postgres DB
bun install                                     # install all workspace deps

# configure the API env (DATABASE_URL, TRUSTED_ORIGINS, PORT)
cp apps/api/.env.example apps/api/.env          # then edit DATABASE_URL if needed

bun --filter @cqrs-demo/api db:migrate          # create the schema
bun --filter @cqrs-demo/api db:seed             # seed cities (Rotterdam jetties)
bun --filter @cqrs-demo/api db:reset            # seed a baseline of event-sourced bookings

bun run dev                                     # API (:3101) + admin (:3100) together
```

Then open the admin at **http://localhost:3100**.

## Commands

Run from the repo root.

### Dev

```bash
bun run dev                                     # API + admin together
bun --filter @cqrs-demo/api dev                 # API only (tsx watch, :3101)
bun --filter @cqrs-demo/admin dev               # admin only (Vite, :3100)
```

### Database (Prisma)

```bash
bun --filter @cqrs-demo/api db:migrate          # prisma migrate dev
bun --filter @cqrs-demo/api db:generate         # regenerate the Prisma client (after schema edits)
bun --filter @cqrs-demo/api db:seed             # seed cities (idempotent upsert)
bun --filter @cqrs-demo/api db:reset            # wipe + recreate a baseline of bookings
bun --filter @cqrs-demo/api seed:bookings       # append more random bookings (additive)
bun --filter @cqrs-demo/api db:studio           # Prisma Studio
```

> On the `cqrs` branch, `db:reset` / `seed:bookings` dispatch real `Created` commands so every
> baseline booking has an event stream and a projected read row.

### Load test

```bash
bun run loadtest cqrs                           # reset → warmup → measured run → save summary
PEAK_VUS=60 HOLD=2m bun run loadtest cqrs       # heavier / longer (env knobs forwarded to k6)
bun run loadtest:compare loadtest/results/crud-*.json loadtest/results/cqrs-*.json
```

Needs the API running (`bun run dev`) and k6 installed. See [loadtest/README.md](loadtest/README.md)
for the scenario, endpoints, and the CRUD-vs-CQRS comparison workflow.

### Quality

```bash
bun run typecheck                               # tsc --noEmit across api + admin
bun run check                                   # Biome lint + format check (whole repo)
bun run check:write                             # Biome auto-fix
```

## Project layout

```
cqrs-demo/
├── apps/
│   ├── api/                     # Hono + oRPC + Prisma 7 (+ Emmett). Owns the data model & API.
│   │   ├── prisma/              # schema.prisma, cities seed data, seed script
│   │   ├── scripts/             # seed-bookings / reset-bookings (event-sourced)
│   │   └── src/
│   │       ├── index.ts         # Hono server entry (routes /rpc/* and /)
│   │       ├── router/          # oRPC router (validation + delegation)
│   │       ├── services/        # bookingService — the single data-access layer
│   │       ├── domain/booking/  # event-sourced write model (events, decide, projection)
│   │       └── lib/             # prisma client + Emmett event store
│   └── admin/                   # TanStack Start operator UI (oRPC client + TanStack Query)
├── loadtest/                    # k6 mixed-workload benchmark (CRUD vs CQRS)
├── packages/                    # shared code (kept thin; empty for now)
├── CLAUDE.md                    # architecture & conventions (the detailed reference)
└── package.json                 # Bun workspace root
```

## Data model

- **`City`** — a watertaxi jetty (`id`, `name`, `jettyNumber`, `zone`, `latitude`, `longitude`).
  Ids are explicit (from the source data), not autoincrement. Seeded via `db:seed`.
- **`TaxiBooking`** — `name`, `pax`, `dateTime`, plus `startLocation` / `destination` relations to
  `City`. On the `cqrs` branch this is the projected **read model**, kept in sync by the inline
  projection.

## Architecture notes

All write and read access to bookings goes through a single **`bookingService`**
(`apps/api/src/services/booking.ts`): reads hit the projected flat table via Prisma, writes go
through Emmett's command handler. The CQRS split is an implementation detail of the service — routes
just validate input (Zod) and delegate. Booking history is read through Emmett's own
`readStream` API (events carry a `now` timestamp in their metadata) rather than querying Emmett's
internal tables directly.

For the full design — write model, event store, inline projection, consistency model, and a couple
of Prisma/Emmett gotchas — see [CLAUDE.md](CLAUDE.md).
