import { randomUUID } from 'node:crypto'
import {
  CommandHandler,
  CommandHandlerStreamVersionConflictRetryOptions,
  IllegalStateError,
} from '@event-driven-io/emmett'
import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import {
  createBooking,
  deleteBooking,
  evolve,
  initialState,
  updateBooking,
} from '../domain/booking'
import { eventStore } from '../lib/eventStore'
import { prisma } from '../lib/prisma'
import { pub } from '../orpc/base'

// Include the related jetties on every booking returned to clients.
const bookingInclude = { startLocation: true, destination: true } as const

const bookingFields = z.object({
  name: z.string().min(1, 'Name is required'),
  pax: z.number().int().min(1, 'At least one passenger').max(50),
  dateTime: z.coerce.date(),
  startLocationId: z.number().int(),
  destinationId: z.number().int(),
})

const differ = (b: { startLocationId: number; destinationId: number }) =>
  b.startLocationId !== b.destinationId
const differMessage = { message: 'Start and destination must differ', path: ['destinationId'] }

const bookingInput = bookingFields.refine(differ, differMessage)
const bookingUpdateInput = bookingFields.extend({ id: z.string() }).refine(differ, differMessage)

// Event-sourced write side. The handler rebuilds state from the stream, applies the
// command, appends the event, and (via the inline projection) updates the read model
// in the same transaction. Retry handles optimistic-concurrency clashes on hot streams.
const handle = CommandHandler({
  evolve,
  initialState,
  retry: CommandHandlerStreamVersionConflictRetryOptions,
})

const streamId = (id: string) => `taxi_booking:${id}`

// Map domain rule violations to oRPC errors (create-on-existing / change-missing).
function toORPCError(error: unknown): never {
  if (error instanceof IllegalStateError) {
    const code = error.message.includes('exists') ? 'CONFLICT' : 'NOT_FOUND'
    throw new ORPCError(code, { message: error.message })
  }
  throw error
}

export const router = {
  health: pub.handler(() => ({ status: 'ok' as const })),

  cities: {
    // All jetties, sorted by name — feeds the start/destination dropdowns.
    list: pub.handler(() => prisma.city.findMany({ orderBy: { name: 'asc' } })),
  },

  bookings: {
    // ----- Read side: plain flat-table queries against the projected read model. -----
    list: pub
      .input(
        z.object({
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(1).max(100).default(10),
        }),
      )
      .handler(async ({ input }) => {
        const { page, pageSize } = input
        const [items, countRows] = await Promise.all([
          prisma.taxiBooking.findMany({
            include: bookingInclude,
            orderBy: { dateTime: 'desc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          // Emmett/dumbo installs a global pg int8 parser (→ BigInt) for stream
          // positions, which trips Prisma's `.count()` (COUNT(*) is int8). Cast to
          // int4 in a raw query so it comes back as a plain number.
          prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM taxi_booking`,
        ])
        const total = countRows[0]?.count ?? 0
        return { items, total, page, pageSize }
      }),

    get: pub.input(z.object({ id: z.string() })).handler(async ({ input }) => {
      const booking = await prisma.taxiBooking.findUnique({
        where: { id: input.id },
        include: bookingInclude,
      })
      if (!booking) throw new ORPCError('NOT_FOUND', { message: 'Booking not found' })
      return booking
    }),

    // The booking's full change history, straight from the event store
    // (one row per appended event). stream_position is bigint → cast to int
    // to avoid the global pg int8 parser (see the list count above).
    history: pub.input(z.object({ id: z.string() })).handler(
      ({ input }) =>
        prisma.$queryRaw<
          { position: number; type: string; data: Record<string, unknown>; at: Date }[]
        >`
        SELECT stream_position::int AS position,
               message_type        AS type,
               message_data        AS data,
               created             AS at
        FROM emt_messages
        WHERE stream_id = ${`taxi_booking:${input.id}`}
        ORDER BY stream_position ASC
      `,
    ),

    // ----- Write side: commands -> events -> inline projection into taxi_booking. -----
    create: pub.input(bookingInput).handler(async ({ input }) => {
      const id = randomUUID()
      const fields = { id, ...input, dateTime: input.dateTime.toISOString() }
      try {
        await handle(eventStore, streamId(id), (state) => createBooking(fields, state))
      } catch (error) {
        toORPCError(error)
      }
      return prisma.taxiBooking.findUniqueOrThrow({ where: { id }, include: bookingInclude })
    }),

    update: pub.input(bookingUpdateInput).handler(async ({ input }) => {
      const { id } = input
      const fields = { ...input, dateTime: input.dateTime.toISOString() }
      try {
        await handle(eventStore, streamId(id), (state) => updateBooking(fields, state))
      } catch (error) {
        toORPCError(error)
      }
      return prisma.taxiBooking.findUniqueOrThrow({ where: { id }, include: bookingInclude })
    }),

    delete: pub.input(z.object({ id: z.string() })).handler(async ({ input }) => {
      try {
        await handle(eventStore, streamId(input.id), (state) => deleteBooking(input.id, state))
      } catch (error) {
        toORPCError(error)
      }
      return { id: input.id }
    }),
  },
}

export type AppRouter = typeof router
