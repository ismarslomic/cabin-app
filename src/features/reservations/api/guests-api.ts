import { notifyGuestsChanged } from '@/features/reservations/events/guests-changed.ts'
import type { Guest, GuestCreate } from '@/features/reservations/api/types.ts'
import { ensureOk } from '@/shared/lib/api-error.ts'
import { appFetch } from '@/shared/lib/http.ts'

let cached: Promise<Guest[]> | undefined

async function requestGuests(): Promise<Guest[]> {
  const response = await appFetch('/api/guests', { headers: { Accept: 'application/json' } })
  await ensureOk(response)
  return (await response.json()) as Guest[]
}

/** All guests, sorted by first name. One copy per session; a failed load is not cached. */
export function loadGuests(): Promise<Guest[]> {
  if (cached) return cached
  const promise: Promise<Guest[]> = requestGuests().catch((error: unknown) => {
    // Only forget this load: the cache may have been reset and filled again meanwhile.
    if (cached === promise) cached = undefined
    throw error
  })
  cached = promise
  return promise
}

/** Forgets the cached guests, so the next `loadGuests` asks the API again. */
export function resetGuestsCache(): void {
  cached = undefined
}

/**
 * Registers a guest (admin only) and returns it, with its generated id. Once the API said OK the
 * cached guests are forgotten and everyone showing guests is told.
 */
export async function createGuest(request: GuestCreate): Promise<Guest> {
  const response = await appFetch('/api/guests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(request),
  })
  await ensureOk(response)
  const guest = (await response.json()) as Guest
  resetGuestsCache()
  notifyGuestsChanged()
  return guest
}
