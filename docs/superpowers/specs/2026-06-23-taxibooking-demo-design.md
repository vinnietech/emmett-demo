# Design — cqrs-demo (TaxiBooking demo, Emmett-ready)

**Date:** 2026-06-23
**Status:** Approved

## Purpose

A throwaway demo app to evaluate the [Emmett](https://github.com/event-driven-io/emmett)
event-sourcing / CQRS library. It reuses the **Ludus** monorepo architecture and tech stack, trimmed
to **api + admin** (no mobile) with **no authentication**. The domain is **watertaxi bookings** in
Rotterdam. Emmett is added in a later iteration; for now the write path is plain Prisma CRUD,
structured so Emmett can slot in without changing the API surface or admin UI.

## Decisions (locked)

- **Database:** PostgreSQL (matches Ludus; natural fit for Emmett's event store later).
- **Write model now:** plain Prisma CRUD via oRPC procedures (refactor to Emmett command handlers
  + projections later).
- **Scope:** full scaffold, installed, migrated, seeded, and verified to boot/build.
- **Auth:** none. No better-auth, no user/session tables, no admin gate.
- `zone` stored as `String` (values `east` | `centre` | `west`) rather than an enum, to match the
  raw source data simply.
- `bookings.delete` is included (an admin table normally needs it).

## Architecture

Bun monorepo, scope `@cqrs-demo/*`.

- **`apps/api`** — Hono + oRPC + Prisma 7 + PostgreSQL. Public oRPC procedures only.
- **`apps/admin`** — TanStack Start + shadcn/ui (`@base-ui/react`, style `base-nova`) + Tailwind v4.

Type flow: admin imports only `AppRouter` (type-only) from the API. Everything else verbatim from
Ludus (configs, Biome, hoisted linker, Volta Node 24 pin, Prisma 7 `prisma-client` generator +
driver adapter).

## Data model (Prisma)

```prisma
model City {
  id          Int    @id      // explicit ids from source data (5,6,8,…)
  name        String
  jettyNumber Int
  zone        String           // east | centre | west
  latitude    Float
  longitude   Float
  startBookings TaxiBooking[] @relation("StartLocation")
  destBookings  TaxiBooking[] @relation("Destination")
}

model TaxiBooking {
  id              String   @id @default(cuid())
  name            String
  pax             Int
  dateTime        DateTime
  startLocationId Int
  startLocation   City     @relation("StartLocation", fields: [startLocationId], references: [id])
  destinationId   Int
  destination     City     @relation("Destination", fields: [destinationId], references: [id])
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
```

43 cities are seeded (idempotent upsert) from `prisma/cities.ts`.

## API surface (oRPC, all public, Zod-validated)

- `health` → `{ status: 'ok' }`
- `cities.list` → all cities ordered by name
- `bookings.list` (input `{ page, pageSize }`) → `{ items, total, page, pageSize }`, items include
  `startLocation` + `destination`
- `bookings.get` (`{ id }`)
- `bookings.create` / `bookings.update` (`bookingFields` [+ `id`]) — validates pax 1–50,
  start ≠ destination
- `bookings.delete` (`{ id }`)

## Admin UI

Sidebar with exactly two items: **Taxi Bookings** (`/bookings`) and **Create taxi booking**
(`/bookings/new`). `/` redirects to `/bookings`. Layout is a pathless `_layout` route (no auth gate).

- `/bookings` — paginated data table (date/time, name, pax, from, to) + Edit / Delete per row,
  Previous/Next pagination (page size 10).
- `/bookings/new` — `BookingForm` (name, pax number input, datetime-local, start & destination
  native `<select>` of cities) → `bookings.create`.
- `/bookings/$id` — same `BookingForm` pre-filled → `bookings.update`.

Data access via `orpc` + TanStack Query (`queryOptions` / `mutationOptions`), invalidating the list
on mutations.

## Out of scope (now)

- Emmett event store / command handlers / projections (later iteration — see CLAUDE.md TODO).
- Authentication, mobile app, tests, CI/CD, deployment.
