# Implementation Plan — cqrs-demo

Tracks the build of the watertaxi TaxiBooking demo (architecture cloned from Ludus, api + admin,
no auth). See `docs/superpowers/specs/2026-06-23-taxibooking-demo-design.md` for the design.

## Phase 1 — Monorepo scaffold ✅
- [x] Root `package.json` (Bun workspaces, Volta Node 24 pin, react overrides, scripts)
- [x] `bunfig.toml` (hoisted linker), `tsconfig.base.json`, `biome.json`, `.gitignore`

## Phase 2 — API (`apps/api`) ✅
- [x] `package.json` (Hono, oRPC, Prisma 7, pg adapter, zod) — better-auth removed
- [x] `tsconfig.json`, `.env` / `.env.example`, `prisma.config.ts`
- [x] `prisma/schema.prisma` — `City` + `TaxiBooking` (`prisma-client` generator, driver adapter)
- [x] `prisma/cities.ts` (43 Rotterdam jetties) + idempotent `prisma/seed.ts`
- [x] `src/lib/prisma.ts`, `src/orpc/base.ts` (single public `pub` builder)
- [x] `src/router/index.ts` — `cities.list`, `bookings.{list,get,create,update,delete}` (Zod)
- [x] `src/index.ts` — Hono entry (CORS + `/rpc/*`), no auth/session injection

## Phase 3 — Admin (`apps/admin`) ✅
- [x] `package.json` (TanStack Start, base-ui, tailwind v4) — better-auth removed
- [x] Configs: `tsconfig.json`, `vite.config.ts`, `components.json`, `tsr.config.json`, `.env`
- [x] Verbatim from Ludus: `styles.css`, `router.tsx`, `lib/utils.ts`, `hooks/use-mobile.ts`,
      `integrations/tanstack-query/*`, `components/ui/*` (button, input, sidebar, sheet, separator,
      skeleton, tooltip, avatar, dropdown-menu)
- [x] New UI: `components/ui/{table,label,card}.tsx`
- [x] `lib/orpc.ts` (typed client, no cookies)
- [x] `components/app-sidebar.tsx` (two nav items), `components/booking-form.tsx` (shared)
- [x] Routes: `__root.tsx`, `_layout.tsx` (sidebar, no auth gate), `_layout/index.tsx` (→ /bookings),
      `_layout/bookings.index.tsx` (list+pagination), `_layout/bookings.new.tsx`,
      `_layout/bookings.$id.tsx` (edit)

## Phase 4 — Install & verify ✅
- [x] `git init`
- [x] `bun install` (Node 24 via Volta — pinned in each app's package.json)
- [x] `createdb cqrs_demo`
- [x] `db:generate` + `db:migrate` (`20260623122440_init`) + `db:seed` (43 cities)
- [x] API boots; verified `cities.list`, `bookings.{list,create,delete}` + validation over RPC
- [x] `bun --filter @cqrs-demo/admin build` succeeds (route tree generated)
- [x] `bun run typecheck` clean; `bun run check` clean

## Phase 5 — Emmett (future, not in this pass)
- [ ] Add Emmett PostgreSQL event store
- [ ] Convert `bookings.create`/`update` to command handlers appending events
- [ ] Project events into the read model the queries read from
- [ ] Keep oRPC procedure signatures stable (admin UI unchanged)
