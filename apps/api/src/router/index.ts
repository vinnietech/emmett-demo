import { IllegalStateError } from '@event-driven-io/emmett'
import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { pub } from '../orpc/base'
import { bookingService } from '../services/booking'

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

// Map domain rule violations (raised by the command handlers) to oRPC errors:
// create-on-existing -> CONFLICT, change-missing -> NOT_FOUND.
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
    list: pub
      .input(
        z.object({
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(1).max(100).default(10),
        }),
      )
      .handler(({ input }) => bookingService.list(input.page, input.pageSize)),

    get: pub.input(z.object({ id: z.string() })).handler(async ({ input }) => {
      const booking = await bookingService.get(input.id)
      if (!booking) throw new ORPCError('NOT_FOUND', { message: 'Booking not found' })
      return booking
    }),

    history: pub
      .input(z.object({ id: z.string() }))
      .handler(({ input }) => bookingService.history(input.id)),

    create: pub
      .input(bookingInput)
      .handler(({ input }) => bookingService.create(input).catch(toORPCError)),

    update: pub.input(bookingUpdateInput).handler(({ input }) => {
      const { id, ...fields } = input
      return bookingService.update(id, fields).catch(toORPCError)
    }),

    delete: pub
      .input(z.object({ id: z.string() }))
      .handler(({ input }) => bookingService.remove(input.id).catch(toORPCError)),
  },
}

export type AppRouter = typeof router
