import type { Event } from '@event-driven-io/emmett'

// Full booking field set carried by create/update events. `dateTime` is an ISO
// string because events are persisted as JSON (Date would round-trip as a string).
export type BookingFields = {
  id: string
  name: string
  pax: number
  dateTime: string
  startLocationId: number
  destinationId: number
}

// Event metadata we own (separate from Emmett's stored positions/messageId). `now`
// is the command time, stamped at append; it's what the history view reads back via
// `readStream` — Emmett does not surface its internal `created` column through the API.
export type TaxiBookingEventMetadata = { now: string }

// The write model: every change to a booking is one of these events. The stream
// (`taxi_booking:{id}`) is the complete, ordered history of the booking.
export type TaxiBookingCreated = Event<'TaxiBookingCreated', BookingFields, TaxiBookingEventMetadata>
export type TaxiBookingUpdated = Event<'TaxiBookingUpdated', BookingFields, TaxiBookingEventMetadata>
export type TaxiBookingDeleted = Event<
  'TaxiBookingDeleted',
  { id: string },
  TaxiBookingEventMetadata
>

export type TaxiBookingEvent = TaxiBookingCreated | TaxiBookingUpdated | TaxiBookingDeleted
