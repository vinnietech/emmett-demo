import { projections } from '@event-driven-io/emmett'
import { getPostgreSQLEventStore } from '@event-driven-io/emmett-postgresql'
import { bookingReadModelProjection } from '../domain/booking'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL is not set')
}

// Emmett manages its own pg pool from the connection string (separate from Prisma's
// adapter-pg pool, same database). The booking projection is registered INLINE, so
// it commits in the same transaction as each appended event.
const globalForEventStore = globalThis as unknown as {
  eventStore?: ReturnType<typeof getPostgreSQLEventStore>
}

export const eventStore =
  globalForEventStore.eventStore ??
  getPostgreSQLEventStore(connectionString, {
    projections: projections.inline([bookingReadModelProjection]),
    schema: { autoMigration: 'CreateOrUpdate' },
  })

if (process.env.NODE_ENV !== 'production') {
  globalForEventStore.eventStore = eventStore
}

// Create the Emmett event-store tables (events/streams/etc.) if they don't exist.
export async function migrateEventStore() {
  await eventStore.schema.migrate()
}
