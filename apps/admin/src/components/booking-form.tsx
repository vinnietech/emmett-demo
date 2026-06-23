import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { orpc } from '@/lib/orpc'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Card, CardContent } from './ui/card'
import { Input } from './ui/input'
import { Label } from './ui/label'

export interface BookingFormValues {
  name: string
  pax: number
  dateTime: string // ISO string
  startLocationId: number
  destinationId: number
}

interface BookingFormProps {
  defaultValues?: Partial<BookingFormValues>
  submitLabel: string
  pending?: boolean
  error?: string | null
  onSubmit: (values: BookingFormValues) => void
}

// Turn an ISO string (or undefined) into the `YYYY-MM-DDTHH:mm` value a
// datetime-local input expects, in local time.
function toLocalInput(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const selectClass =
  'h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function BookingForm({
  defaultValues,
  submitLabel,
  pending,
  error,
  onSubmit,
}: BookingFormProps) {
  const { data: cities, isLoading } = useQuery(orpc.cities.list.queryOptions())

  const [name, setName] = useState(defaultValues?.name ?? '')
  const [pax, setPax] = useState(String(defaultValues?.pax ?? 1))
  const [dateTime, setDateTime] = useState(toLocalInput(defaultValues?.dateTime))
  const [startLocationId, setStartLocationId] = useState(
    defaultValues?.startLocationId ? String(defaultValues.startLocationId) : '',
  )
  const [destinationId, setDestinationId] = useState(
    defaultValues?.destinationId ? String(defaultValues.destinationId) : '',
  )

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onSubmit({
      name: name.trim(),
      pax: Number(pax),
      dateTime: new Date(dateTime).toISOString(),
      startLocationId: Number(startLocationId),
      destinationId: Number(destinationId),
    })
  }

  return (
    <Card className="max-w-xl">
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Passenger name"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pax">Passengers</Label>
              <Input
                id="pax"
                type="number"
                min={1}
                max={50}
                value={pax}
                onChange={(e) => setPax(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateTime">Date &amp; time</Label>
              <Input
                id="dateTime"
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start">Start location</Label>
              <select
                id="start"
                className={cn(selectClass)}
                value={startLocationId}
                onChange={(e) => setStartLocationId(e.target.value)}
                disabled={isLoading}
                required
              >
                <option value="" disabled>
                  Select a jetty…
                </option>
                {cities?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (#{c.jettyNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="destination">Destination</Label>
              <select
                id="destination"
                className={cn(selectClass)}
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                disabled={isLoading}
                required
              >
                <option value="" disabled>
                  Select a jetty…
                </option>
                {cities?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (#{c.jettyNumber})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
