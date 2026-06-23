import type { TaxiBookingEvent } from './events'

// Aggregate state, rebuilt by folding the stream's events via `evolve`.
export type BookingState =
  | { status: 'new' }
  | {
      status: 'active'
      name: string
      pax: number
      dateTime: string
      startLocationId: number
      destinationId: number
    }
  | { status: 'deleted' }

export const initialState = (): BookingState => ({ status: 'new' })

export const evolve = (_state: BookingState, event: TaxiBookingEvent): BookingState => {
  switch (event.type) {
    case 'TaxiBookingCreated':
    case 'TaxiBookingUpdated': {
      const { name, pax, dateTime, startLocationId, destinationId } = event.data
      return { status: 'active', name, pax, dateTime, startLocationId, destinationId }
    }
    case 'TaxiBookingDeleted':
      return { status: 'deleted' }
    default:
      return _state
  }
}
