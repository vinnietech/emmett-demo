import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate, useParams } from '@tanstack/react-router'
import { BookingForm } from '@/components/booking-form'
import { orpc } from '@/lib/orpc'

export const Route = createFileRoute('/_layout/bookings/$id/edit')({
  component: EditBooking,
})

function EditBooking() {
  const { id } = useParams({ from: '/_layout/bookings/$id/edit' })
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: booking, isLoading } = useQuery(orpc.bookings.get.queryOptions({ input: { id } }))

  const update = useMutation(
    orpc.bookings.update.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.bookings.list.key() })
        await queryClient.invalidateQueries({ queryKey: orpc.bookings.get.key({ input: { id } }) })
        await queryClient.invalidateQueries({
          queryKey: orpc.bookings.history.key({ input: { id } }),
        })
        // Back to the detail page so the new event shows up in the history.
        navigate({ to: '/bookings/$id', params: { id } })
      },
    }),
  )

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>
  if (!booking) return <p className="text-destructive">Booking not found.</p>

  return (
    <BookingForm
      submitLabel="Save changes"
      pending={update.isPending}
      error={update.error?.message ?? null}
      defaultValues={{
        name: booking.name,
        pax: booking.pax,
        dateTime: new Date(booking.dateTime).toISOString(),
        startLocationId: booking.startLocationId,
        destinationId: booking.destinationId,
      }}
      onSubmit={(values) => update.mutate({ id, ...values })}
    />
  )
}
