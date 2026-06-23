import 'dotenv/config'
import { prisma } from '../src/lib/prisma'
import { generateBookings } from './fake-bookings'

// Reset bookings to a fixed baseline so load-test runs start identical.
// Truncates taxi_booking, then inserts BASELINE rows. Cities are left intact.
//   bun --filter @cqrs-demo/api db:reset
//   BASELINE=500 bun --filter @cqrs-demo/api db:reset

const BASELINE = Number(process.env.BASELINE ?? 200)

async function main() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "taxi_booking" RESTART IDENTITY CASCADE')

  const cities = await prisma.city.findMany({ select: { id: true } })
  const data = generateBookings(
    cities.map((c) => c.id),
    BASELINE,
  )
  const result = await prisma.taxiBooking.createMany({ data })
  console.log(`Reset taxi_booking → ${result.count} baseline bookings.`)
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
