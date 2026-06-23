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

// The write model: every change to a booking is one of these events. The stream
// (`taxi_booking:{id}`) is the complete, ordered history of the booking.
export type TaxiBookingCreated = Event<'TaxiBookingCreated', BookingFields>
export type TaxiBookingUpdated = Event<'TaxiBookingUpdated', BookingFields>
export type TaxiBookingDeleted = Event<'TaxiBookingDeleted', { id: string }>

export type TaxiBookingEvent = TaxiBookingCreated | TaxiBookingUpdated | TaxiBookingDeleted
