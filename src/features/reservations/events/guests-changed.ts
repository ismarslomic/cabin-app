import { invalidate, useOnInvalidation } from '@/shared/lib/invalidation.ts'

const TOPIC = 'guests'

/** Says that the guests changed (a guest was registered). The API call does it after the API said OK. */
export function notifyGuestsChanged(): void {
  invalidate(TOPIC)
}

/**
 * Calls `refetch` when the guests changed anywhere in the app after this component mounted. A
 * data hook that holds the guest list passes its silent reload. Do not add a reload to the
 * callback of the popup that registers a guest: this one covers it.
 */
export function useOnGuestsChanged(refetch: () => void): void {
  useOnInvalidation(TOPIC, refetch)
}
