import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { BookingForm } from '@/components/booking-form'
import { orpc } from '@/lib/orpc'

export const Route = createFileRoute('/_layout/bookings/new')({
  component: NewBooking,
})

function NewBooking() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const create = useMutation(
    orpc.bookings.create.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.bookings.list.key() })
        navigate({ to: '/bookings' })
      },
    }),
  )

  return (
    <BookingForm
      submitLabel="Create booking"
      pending={create.isPending}
      error={create.error?.message ?? null}
      onSubmit={(values) => create.mutate(values)}
    />
  )
}
