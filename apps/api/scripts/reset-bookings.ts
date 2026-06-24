import { randomUUID } from 'node:crypto'
import 'dotenv/config'
import { CommandHandler } from '@event-driven-io/emmett'
import { createBooking, evolve, initialState } from '../src/domain/booking'
import { eventStore, migrateEventStore } from '../src/lib/eventStore'
import { prisma } from '../src/lib/prisma'
import { generateBookings } from './fake-bookings'

// CQRS reset: wipe the event store AND the read model, then recreate a fixed
// baseline by dispatching Created commands (so every baseline booking has a real
// event stream — required for later update/delete commands to find their stream).
//   bun --filter @cqrs-demo/api db:reset
//   BASELINE=500 bun --filter @cqrs-demo/api db:reset

const BASELINE = Number(process.env.BASELINE ?? 200)
const handle = CommandHandler({ evolve, initialState })

async function main() {
  await migrateEventStore()

  // Truncate Emmett's event/stream tables, then the flat read model.
  await eventStore.schema.dangerous.truncate({ resetSequences: true })
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "taxi_booking" RESTART IDENTITY CASCADE')

  const cities = await prisma.city.findMany({ select: { id: true } })
  const fakes = generateBookings(
    cities.map((c) => c.id),
    BASELINE,
  )

  for (const f of fakes) {
    const id = randomUUID()
    const now = new Date().toISOString()
    await handle(eventStore, `taxi_booking:${id}`, (state) =>
      createBooking(
        {
          id,
          name: f.name,
          pax: f.pax,
          dateTime: f.dateTime.toISOString(),
          startLocationId: f.startLocationId,
          destinationId: f.destinationId,
        },
        now,
        state,
      ),
    )
  }

  console.log(`Reset → ${BASELINE} baseline bookings (event-sourced via Emmett).`)
}

main()
  .then(async () => {
    await eventStore.close()
    await prisma.$disconnect()
  })
  .catch(async (error) => {
    console.error(error)
    await eventStore.close()
    await prisma.$disconnect()
    process.exit(1)
  })
