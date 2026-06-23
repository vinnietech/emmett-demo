import 'dotenv/config'
import { prisma } from '../src/lib/prisma'

// Generate N random TaxiBookings for demo/testing. Run with:
//   bun --filter @cqrs-demo/api seed:bookings
// Optional count via env: COUNT=500 bun --filter @cqrs-demo/api seed:bookings

const COUNT = Number(process.env.COUNT ?? 200)

const firstNames = [
  'Sanne', 'Daan', 'Emma', 'Sem', 'Tess', 'Lucas', 'Julia', 'Finn', 'Sara', 'Bram',
  'Lotte', 'Noah', 'Eva', 'Liam', 'Mila', 'Lars', 'Fenna', 'Thomas', 'Anna', 'Jesse',
  'Roos', 'Tim', 'Maud', 'Ruben', 'Lieke', 'Stijn', 'Nora', 'Gijs', 'Sophie', 'Joris',
]
const lastNames = [
  'de Vries', 'Jansen', 'van Dijk', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer',
  'Mulder', 'de Groot', 'Bos', 'Vos', 'Peters', 'Hendriks', 'van Leeuwen', 'Dekker',
  'Brouwer', 'de Wit', 'Dijkstra', 'Kok',
]

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T
const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min

async function main() {
  const cities = await prisma.city.findMany({ select: { id: true } })
  if (cities.length < 2) {
    throw new Error('Need at least 2 cities seeded first (run db:seed).')
  }
  const cityIds = cities.map((c) => c.id)

  const now = Date.now()
  const data = Array.from({ length: COUNT }, () => {
    const startLocationId = pick(cityIds)
    let destinationId = pick(cityIds)
    while (destinationId === startLocationId) destinationId = pick(cityIds)

    // Random moment within +/- 30 days of now.
    const dateTime = new Date(now + randInt(-30, 30) * 24 * 60 * 60 * 1000 + randInt(0, 86_399) * 1000)

    return {
      name: `${pick(firstNames)} ${pick(lastNames)}`,
      pax: randInt(1, 8),
      dateTime,
      startLocationId,
      destinationId,
    }
  })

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
