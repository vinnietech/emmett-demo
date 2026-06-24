import { randomUUID } from 'node:crypto'
import {
  CommandHandler,
  CommandHandlerStreamVersionConflictRetryOptions,
} from '@event-driven-io/emmett'
import {
  createBooking,
  deleteBooking,
  evolve,
  initialState,
  type TaxiBookingEvent,
  updateBooking,
} from '../domain/booking'
import { eventStore } from '../lib/eventStore'
import { prisma } from '../lib/prisma'

// Single entry point for booking persistence. Routes call this service and never
// touch Prisma or the event store directly — the CQRS split (reads from the
// projected flat table, writes through the command handler) lives in here.

// Include the related jetties on every booking returned to clients.
const include = { startLocation: true, destination: true } as const

// Event-sourced write side. The handler rebuilds state from the stream, applies the
// command, appends the event, and (via the inline projection) updates the read model
// in the same transaction. Retry handles optimistic-concurrency clashes on hot streams.
const handle = CommandHandler({
  evolve,
  initialState,
  retry: CommandHandlerStreamVersionConflictRetryOptions,
})

const streamId = (id: string) => `taxi_booking:${id}`

// `dateTime` is a Date at the service boundary; the write model persists it as an
// ISO string (events round-trip through JSON), so the conversion happens here.
type BookingInput = {
  name: string
  pax: number
  dateTime: Date
  startLocationId: number
  destinationId: number
}

export const bookingService = {
  // ----- Read side: plain flat-table queries against the projected read model. -----
  async list(page: number, pageSize: number) {
    const [items, countRows] = await Promise.all([
      prisma.taxiBooking.findMany({
        include,
        orderBy: { dateTime: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      // Emmett/dumbo installs a global pg int8 parser (→ BigInt) for stream
      // positions, which trips Prisma's `.count()` (COUNT(*) is int8). Cast to
      // int4 in a raw query so it comes back as a plain number.
      prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM taxi_booking`,
    ])
    return { items, total: countRows[0]?.count ?? 0, page, pageSize }
  },

  get: (id: string) =>
    prisma.taxiBooking.findUnique({ where: { id }, include }),

  // The booking's full change history, read through Emmett's own API (one entry per
  // appended event) rather than querying its internal `emt_messages` table — this
  // stays decoupled from the store's schema and hands back typed events. `position`
  // is a bigint stream position → Number for JSON; `at` is the command time we stamp
  // into event metadata on append (Emmett doesn't expose its internal `created`).
  async history(id: string) {
    const { events } = await eventStore.readStream<TaxiBookingEvent>(streamId(id))
    return (events ?? []).map((e) => ({
      position: Number(e.metadata.streamPosition),
      type: e.type,
      data: e.data as Record<string, unknown>,
      at: e.metadata.now,
    }))
  },

  // ----- Write side: commands -> events -> inline projection into taxi_booking. -----
  async create(input: BookingInput) {
    const id = randomUUID()
    const now = new Date().toISOString()
    const fields = { id, ...input, dateTime: input.dateTime.toISOString() }
    await handle(eventStore, streamId(id), (state) => createBooking(fields, now, state))
    return prisma.taxiBooking.findUniqueOrThrow({ where: { id }, include })
  },

  async update(id: string, input: BookingInput) {
    const now = new Date().toISOString()
    const fields = { id, ...input, dateTime: input.dateTime.toISOString() }
    await handle(eventStore, streamId(id), (state) => updateBooking(fields, now, state))
    return prisma.taxiBooking.findUniqueOrThrow({ where: { id }, include })
  },

  async remove(id: string) {
    const now = new Date().toISOString()
    await handle(eventStore, streamId(id), (state) => deleteBooking(id, now, state))
    return { id }
  },
}
