import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { orpc } from '@/lib/orpc'

export const Route = createFileRoute('/_layout/bookings/')({
  component: BookingsList,
})

const PAGE_SIZE = 10

function formatDateTime(value: string | Date): string {
  return new Date(value).toLocaleString('nl-NL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function BookingsList() {
  const [page, setPage] = useState(1)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery(
    orpc.bookings.list.queryOptions({ input: { page, pageSize: PAGE_SIZE } }),
  )

  const deleteBooking = useMutation(
    orpc.bookings.delete.mutationOptions({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.bookings.list.key() }),
    }),
  )

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{total} booking(s)</p>
        <Button render={<Link to="/bookings/new" />}>New booking</Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date &amp; time</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Pax</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No bookings yet.
                </TableCell>
              </TableRow>
            ) : (
              items.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>{formatDateTime(b.dateTime)}</TableCell>
                  <TableCell className="font-medium">{b.name}</TableCell>
                  <TableCell>{b.pax}</TableCell>
                  <TableCell>{b.startLocation.name}</TableCell>
                  <TableCell>{b.destination.name}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link to="/bookings/$id" params={{ id: b.id }} />}
                    >
                      View
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link to="/bookings/$id/edit" params={{ id: b.id }} />}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (confirm(`Delete booking for ${b.name}?`)) {
                          deleteBooking.mutate({ id: b.id })
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-end gap-3">
        <span className="text-sm text-muted-foreground">
          Page {page} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
