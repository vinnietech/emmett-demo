import { randomUUID } from 'node:crypto'
import 'dotenv/config'
import { CommandHandler } from '@event-driven-io/emmett'
import { createBooking, evolve, initialState } from '../src/domain/booking'
import { eventStore, migrateEventStore } from '../src/lib/eventStore'
import { prisma } from '../src/lib/prisma'
import { generateBookings } from './fake-bookings'

// Append N random bookings (additive), event-sourced through Emmett so each one
// gets a real stream + read-model row. Run with:
//   bun --filter @cqrs-demo/api seed:bookings
//   COUNT=500 bun --filter @cqrs-demo/api seed:bookings

const COUNT = Number(process.env.COUNT ?? 200)
const handle = CommandHandler({ evolve, initialState })

async function main() {
  await migrateEventStore()

  const cities = await prisma.city.findMany({ select: { id: true } })
  const fakes = generateBookings(
    cities.map((c) => c.id),
    COUNT,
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

  console.log(`Created ${COUNT} dummy bookings (event-sourced).`)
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
