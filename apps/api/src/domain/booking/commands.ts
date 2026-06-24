import { IllegalStateError } from '@event-driven-io/emmett'
import type { BookingState } from './booking'
import type {
  BookingFields,
  TaxiBookingCreated,
  TaxiBookingDeleted,
  TaxiBookingUpdated,
} from './events'

// Business rules: command + current state -> event (or throw). These are pure —
// `now` (the event time) is injected by the caller rather than read from the clock,
// so the deciders stay deterministic. Invoked by the CommandHandler after it has
// rebuilt state from the stream.

export const createBooking = (
  fields: BookingFields,
  now: string,
  state: BookingState,
): TaxiBookingCreated => {
  if (state.status === 'active') throw new IllegalStateError('Booking already exists')
  return { type: 'TaxiBookingCreated', data: fields, metadata: { now } }
}

export const updateBooking = (
  fields: BookingFields,
  now: string,
  state: BookingState,
): TaxiBookingUpdated => {
  if (state.status !== 'active') throw new IllegalStateError('Booking not found')
  return { type: 'TaxiBookingUpdated', data: fields, metadata: { now } }
}

export const deleteBooking = (
  id: string,
  now: string,
  state: BookingState,
): TaxiBookingDeleted => {
  if (state.status !== 'active') throw new IllegalStateError('Booking not found')
  return { type: 'TaxiBookingDeleted', data: { id }, metadata: { now } }
}
