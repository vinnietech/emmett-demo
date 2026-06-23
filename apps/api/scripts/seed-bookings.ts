import 'dotenv/config'
import { prisma } from '../src/lib/prisma'
import { generateBookings } from './fake-bookings'

// Append N random TaxiBookings (additive). Run with:
//   bun --filter @cqrs-demo/api seed:bookings
//   COUNT=500 bun --filter @cqrs-demo/api seed:bookings

const COUNT = Number(process.env.COUNT ?? 200)

async function main() {
  const cities = await prisma.city.findMany({ select: { id: true } })
  const data = generateBookings(
    cities.map((c) => c.id),
    COUNT,
  )
  const result = await prisma.taxiBooking.createMany({ data })
  console.log(`Created ${result.count} dummy bookings.`)
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
