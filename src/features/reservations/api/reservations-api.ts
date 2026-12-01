import type {
  Reservation,
  ReservationCreate,
  ReservationUpdate,
} from '@/features/reservations/api/types.ts'
import { ensureOk } from '@/shared/lib/api-error.ts'
import { appFetch } from '@/shared/lib/http.ts'

/**
 * Reservations that overlap the window: `from` is the first day (inclusive), `to` the day after
 * the last day (exclusive), both `yyyy-MM-dd` (UTC dates).
 */
export async function fetchReservations(from: string, to: string): Promise<Reservation[]> {
  const query = new URLSearchParams({ from, to })
  const response = await appFetch(`/api/reservations?${query.toString()}`, {
    headers: { Accept: 'application/json' },
  })
  await ensureOk(response)
  return (await response.json()) as Reservation[]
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
}
