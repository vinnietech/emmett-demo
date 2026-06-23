import { sql } from '@event-driven-io/dumbo'
import { postgreSQLRawSQLProjection } from '@event-driven-io/emmett-postgresql'
import type { TaxiBookingEvent } from './events'

// Inline projection: runs in the SAME transaction as the event append, so the
// flat read model (the Prisma-owned `taxi_booking` table) is updated atomically
// with the write — reads are immediately consistent (read-your-writes).
//
// `version` tracks the number of events applied to the booking: Created inserts
// version 1; each subsequent Updated bumps it. Placeholders use dumbo's pg-format
// style — %L safely quotes literals (no injection).
export const bookingReadModelProjection = postgreSQLRawSQLProjection<TaxiBookingEvent>({
  name: 'taxi_booking_read_model',
  canHandle: ['TaxiBookingCreated', 'TaxiBookingUpdated', 'TaxiBookingDeleted'],
  evolve: (event) => {
    if (event.type === 'TaxiBookingDeleted') {
      return sql('DELETE FROM taxi_booking WHERE id = %L', event.data.id)
    }

    const { id, name, pax, dateTime, startLocationId, destinationId } = event.data
    return sql(
      `INSERT INTO taxi_booking
         (id, name, pax, "dateTime", "startLocationId", "destinationId", "createdAt", "updatedAt", version)
       VALUES (%L, %L, %L, %L, %L, %L, NOW(), NOW(), 1)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         pax = EXCLUDED.pax,
         "dateTime" = EXCLUDED."dateTime",
         "startLocationId" = EXCLUDED."startLocationId",
         "destinationId" = EXCLUDED."destinationId",
         "updatedAt" = NOW(),
         version = taxi_booking.version + 1`,
      id,
      name,
      pax,
      dateTime,
      startLocationId,
      destinationId,
    )
  },
})
