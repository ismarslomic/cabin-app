import { invalidate, useOnInvalidation } from '@/shared/lib/invalidation.ts'

const TOPIC = 'reservations'

/**
 * Says that reservations changed (created, saved, deleted, or found gone). The API calls do it after
 * a successful change; the popups do it for a reservation that turned out to be gone.
 */
export function notifyReservationsChanged(): void {
  invalidate(TOPIC)
}

/**
 * Calls `refetch` when reservations changed anywhere in the app after this page mounted. A page that
 * shows reservations, or numbers made of them, passes its silent reload, so a change made from
 * another tab shows up without a manual refresh. Do not add a reload to the page's own popup
 * callbacks: this one covers them.
 */
export function useOnReservationsChanged(refetch: () => void): void {
  useOnInvalidation(TOPIC, refetch)
}
