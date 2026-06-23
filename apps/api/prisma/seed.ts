import 'dotenv/config'
import { prisma } from '../src/lib/prisma'
import { cities } from './cities'

// Idempotent seed: upsert every city so re-running keeps the table in sync
// without duplicating rows or touching existing bookings.
async function main() {
  for (const city of cities) {
    await prisma.city.upsert({
      where: { id: city.id },
      create: city,
      update: city,
    })
  }
  console.log(`Seeded ${cities.length} cities.`)
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
