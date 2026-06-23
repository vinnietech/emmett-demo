import { ORPCError } from '@orpc/server'
import { z } from 'zod'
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
      .handler(async ({ input }) => {
        const { page, pageSize } = input
        const [items, total] = await Promise.all([
          prisma.taxiBooking.findMany({
            include: bookingInclude,
            orderBy: { dateTime: 'desc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          prisma.taxiBooking.count(),
        ])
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

    create: pub
      .input(bookingInput)
      .handler(({ input }) => prisma.taxiBooking.create({ data: input, include: bookingInclude })),

    update: pub.input(bookingUpdateInput).handler(({ input }) => {
      const { id, ...data } = input
      return prisma.taxiBooking.update({ where: { id }, data, include: bookingInclude })
    }),

    delete: pub.input(z.object({ id: z.string() })).handler(async ({ input }) => {
      await prisma.taxiBooking.delete({ where: { id: input.id } })
      return { id: input.id }
    }),
  },
}

export type AppRouter = typeof router
