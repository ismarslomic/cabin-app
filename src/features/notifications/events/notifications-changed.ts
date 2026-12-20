import { invalidate, useOnInvalidation } from '@/shared/lib/invalidation.ts'

const TOPIC = 'notifications'

/**
 * Says that the read state of notifications changed (one marked read or unread, or all marked
 * read). The API functions call it after a successful change, so the unread badge and an open list
 * fetch again.
 */
export function notifyNotificationsChanged(): void {
  invalidate(TOPIC)
}

/**
 * Calls `refetch` when notifications changed anywhere in the app after this component mounted. The
 * badge and the list pass their silent reload; do not add a reload to the page's own callbacks.
 */
export function useOnNotificationsChanged(refetch: () => void): void {
  useOnInvalidation(TOPIC, refetch)
}
