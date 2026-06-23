import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useParams } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { orpc } from '@/lib/orpc'

export const Route = createFileRoute('/_layout/bookings/$id/')({
  component: BookingDetail,
})

function fmt(value: string | Date): string {
  return new Date(value).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' })
}

const eventStyles: Record<string, string> = {
  TaxiBookingCreated: 'bg-emerald-100 text-emerald-800',
  TaxiBookingUpdated: 'bg-blue-100 text-blue-800',
  TaxiBookingDeleted: 'bg-red-100 text-red-800',
}

function EventBadge({ type }: { type: string }) {
  const label = type.replace('TaxiBooking', '')
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${eventStyles[type] ?? 'bg-muted text-muted-foreground'}`}
    >
      {label}
    </span>
  )
}

function BookingDetail() {
  const { id } = useParams({ from: '/_layout/bookings/$id/' })

  const {
    data: booking,
    isLoading,
    error,
  } = useQuery(orpc.bookings.get.queryOptions({ input: { id } }))
  const { data: history } = useQuery(orpc.bookings.history.queryOptions({ input: { id } }))
  const { data: cities } = useQuery(orpc.cities.list.queryOptions())

  const cityName = (cityId: unknown) =>
    cities?.find((c) => c.id === Number(cityId))?.name ?? `#${cityId}`

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>
  if (error || !booking) return <p className="text-destructive">Booking not found.</p>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{booking.name}</h2>
        <div className="space-x-2">
          <Button variant="outline" render={<Link to="/bookings" />}>
            Back to list
          </Button>
          <Button render={<Link to="/bookings/$id/edit" params={{ id }} />}>Edit</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current booking</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          <Field label="Passengers" value={String(booking.pax)} />
          <Field label="Date & time" value={fmt(booking.dateTime)} />
          <Field label="Revision (version)" value={String(booking.version)} />
          <Field label="From" value={booking.startLocation.name} />
          <Field label="To" value={booking.destination.name} />
          <Field label="Booking id" value={booking.id} mono />
          <Field label="Created" value={fmt(booking.createdAt)} />
          <Field label="Last updated" value={fmt(booking.updatedAt)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change history ({history?.length ?? 0} events)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!history ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((e) => {
                    const d = e.data as {
                      name?: string
                      pax?: number
                      dateTime?: string
                      startLocationId?: number
                      destinationId?: number
                    }
                    return (
                      <TableRow key={e.position}>
                        <TableCell className="text-muted-foreground">{e.position}</TableCell>
                        <TableCell>
                          <EventBadge type={e.type} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{fmt(e.at)}</TableCell>
                        <TableCell className="whitespace-normal">
                          {e.type === 'TaxiBookingDeleted' ? (
                            <span className="text-muted-foreground">Booking deleted</span>
                          ) : (
                            <span>
                              {d.name} · {d.pax} pax · {cityName(d.startLocationId)} →{' '}
                              {cityName(d.destinationId)} · {d.dateTime ? fmt(d.dateTime) : ''}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="space-y-0.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={mono ? 'font-mono text-xs break-all' : ''}>{value}</div>
    </div>
  )
}
