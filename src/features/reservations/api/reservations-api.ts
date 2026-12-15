import type {
  Reservation,
  ReservationCreate,
  ReservationList,
  ReservationUpdate,
} from '@/features/reservations/api/types.ts'
import { notifyReservationsChanged } from '@/features/reservations/events/reservations-changed.ts'
import { ensureOk } from '@/shared/lib/api-error.ts'
import { appFetch } from '@/shared/lib/http.ts'

/**
 * Reservations that overlap the window, grouped as in the live stats: the previous, the current
 * and the next ones, each sorted by start time. `from` is the first day (inclusive), `to` the day
 * after the last day (exclusive), both `yyyy-MM-dd` (UTC dates). Without a window the API returns
 * every reservation the caller may see.
 */
export async function fetchReservationGroups(from?: string, to?: string): Promise<ReservationList> {
  const query = new URLSearchParams()
  if (from !== undefined) query.set('from', from)
  if (to !== undefined) query.set('to', to)
  const queryString = query.size > 0 ? `?${query.toString()}` : ''
  const response = await appFetch(`/api/reservations${queryString}`, {
    headers: { Accept: 'application/json' },
  })
  await ensureOk(response)
  return (await response.json()) as ReservationList
}

/**
 * The same reservations as `fetchReservationGroups`, in one list sorted by start time (then id),
 * for callers that do not care about the state, such as the booked days of the reservation flow.
 */
export async function fetchReservations(from: string, to: string): Promise<Reservation[]> {
  const { previousReservations, currentReservations, nextReservations } =
    await fetchReservationGroups(from, to)
  return [...previousReservations, ...currentReservations, ...nextReservations].sort(
    (a, b) => a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id),
  )
}

/**
 * Creates a reservation (admin and family user only). The answer is not read: once the API said
 * 201 the reservation exists, whatever the body looks like.
 */
export async function createReservation(request: ReservationCreate): Promise<void> {
  const response = await appFetch('/api/reservations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(request),
  })
  await ensureOk(response)
  notifyReservationsChanged()
}

/** One reservation by id, with its current `version`. Ids can start with `_`, so they are encoded. */
export async function getReservation(id: string): Promise<Reservation> {
  const response = await appFetch(`/api/reservations/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json' },
  })
  await ensureOk(response)
  return (await response.json()) as Reservation
}

/**
 * Replaces the times and guests of a reservation (admin and family user only). `request.version`
 * is the version that was read: an outdated one gives 412. The answer is not read, as in
 * `createReservation`.
 */
export async function updateReservation(id: string, request: ReservationUpdate): Promise<void> {
  const response = await appFetch(`/api/reservations/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(request),
  })
  await ensureOk(response)
  notifyReservationsChanged()
}

/** Deletes a reservation. `version` is the version that was read: an outdated one gives 412. */
export async function deleteReservation(id: string, version: number): Promise<void> {
  const response = await appFetch(
    `/api/reservations/${encodeURIComponent(id)}?version=${version}`,
    {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    },
  )
  await ensureOk(response)
  notifyReservationsChanged()
}
