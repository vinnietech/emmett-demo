// Shared fake-data generator for TaxiBooking seed/reset scripts.

const firstNames = [
  'Sanne',
  'Daan',
  'Emma',
  'Sem',
  'Tess',
  'Lucas',
  'Julia',
  'Finn',
  'Sara',
  'Bram',
  'Lotte',
  'Noah',
  'Eva',
  'Liam',
  'Mila',
  'Lars',
  'Fenna',
  'Thomas',
  'Anna',
  'Jesse',
  'Roos',
  'Tim',
  'Maud',
  'Ruben',
  'Lieke',
  'Stijn',
  'Nora',
  'Gijs',
  'Sophie',
  'Joris',
]
const lastNames = [
  'de Vries',
  'Jansen',
  'van Dijk',
  'Bakker',
  'Visser',
  'Smit',
  'Meijer',
  'de Boer',
  'Mulder',
  'de Groot',
  'Bos',
  'Vos',
  'Peters',
  'Hendriks',
  'van Leeuwen',
  'Dekker',
  'Brouwer',
  'de Wit',
  'Dijkstra',
  'Kok',
]

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T
const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min

export interface FakeBooking {
  name: string
  pax: number
  dateTime: Date
  startLocationId: number
  destinationId: number
}

export function generateBookings(cityIds: number[], count: number): FakeBooking[] {
  if (cityIds.length < 2) throw new Error('Need at least 2 cities to generate bookings.')
  const now = Date.now()

  return Array.from({ length: count }, () => {
    const startLocationId = pick(cityIds)
    let destinationId = pick(cityIds)
    while (destinationId === startLocationId) destinationId = pick(cityIds)

    // Random moment within +/- 30 days of now.
    const dateTime = new Date(now + randInt(-30, 30) * 86_400_000 + randInt(0, 86_399) * 1000)

    return {
      name: `${pick(firstNames)} ${pick(lastNames)}`,
      pax: randInt(1, 8),
      dateTime,
      startLocationId,
      destinationId,
    }
  })
}
