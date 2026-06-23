import { IllegalStateError } from '@event-driven-io/emmett'
import type { BookingState } from './booking'
import type {
  BookingFields,
  TaxiBookingCreated,
  TaxiBookingDeleted,
  TaxiBookingUpdated,
} from './events'

// Business rules: command + current state -> event (or throw). These are pure
// and are invoked by the CommandHandler after it has rebuilt state from the stream.

export const createBooking = (fields: BookingFields, state: BookingState): TaxiBookingCreated => {
  if (state.status === 'active') throw new IllegalStateError('Booking already exists')
  return { type: 'TaxiBookingCreated', data: fields }
}

export const updateBooking = (fields: BookingFields, state: BookingState): TaxiBookingUpdated => {
  if (state.status !== 'active') throw new IllegalStateError('Booking not found')
  return { type: 'TaxiBookingUpdated', data: fields }
}

export const deleteBooking = (id: string, state: BookingState): TaxiBookingDeleted => {
  if (state.status !== 'active') throw new IllegalStateError('Booking not found')
  return { type: 'TaxiBookingDeleted', data: { id } }
}
