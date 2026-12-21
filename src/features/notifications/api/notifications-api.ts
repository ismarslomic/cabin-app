import type { AppNotification, NotificationFilter } from '@/features/notifications/api/types.ts'
import { notifyNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { classifyFailure, ensureOk, hasApiStatus } from '@/shared/lib/api-error.ts'
import { appFetch } from '@/shared/lib/http.ts'

const JSON_HEADERS = { Accept: 'application/json' }

// The most the API returns (its default is 100), so a filter that narrows on the server is not cut
// short by the page size. There is no paging: more than this many notifications is not expected.
const MAX_NOTIFICATIONS = 500

const QUERIES: Record<NotificationFilter, string[]> = {
  // Two requests, because the two kinds are not one filter: technical problems still open (read or
  // not), and functional messages not yet read.
  current: ['category=TECHNICAL&status=OPEN', 'category=FUNCTIONAL&read=false'],
  unread: ['read=false'],
  all: [''],
}

async function fetchList(query: string): Promise<AppNotification[]> {
  const parameters = [query, `limit=${MAX_NOTIFICATIONS}`].filter(Boolean).join('&')
  const response = await appFetch(`/api/notifications?${parameters}`, { headers: JSON_HEADERS })
  await ensureOk(response)
  return (await response.json()) as AppNotification[]
}

/**
 * The notifications of a filter, in no promised order (the page sorts them into sections). The
 * `current` filter is the two server queries put together.
 */
export async function fetchNotifications(filter: NotificationFilter): Promise<AppNotification[]> {
  const lists = await Promise.all(QUERIES[filter].map(fetchList))
  return lists.flat()
}

/** One notification of the caller, with the `version` of the caller's read state. */
export async function fetchNotification(id: number): Promise<AppNotification> {
  const response = await appFetch(`/api/notifications/${id}`, { headers: JSON_HEADERS })
  await ensureOk(response)
  return (await response.json()) as AppNotification
}

/** The number the unread badge shows (unread and not resolved). */
export async function fetchUnreadCount(): Promise<number> {
  const response = await appFetch('/api/notifications/unread-count', { headers: JSON_HEADERS })
  await ensureOk(response)
  return ((await response.json()) as { count: number }).count
}

/**
 * Marks a notification read or unread. `version` is the one read with the notification (an old one
 * gives 412). Returns the updated notification, which carries the new `version`.
 */
export async function setNotificationRead(
  id: number,
  version: number,
  read: boolean,
): Promise<AppNotification> {
  const response = await appFetch(`/api/notifications/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...JSON_HEADERS },
    body: JSON.stringify({ version, read }),
  })
  await ensureOk(response)
  const updated = (await response.json()) as AppNotification
  notifyNotificationsChanged()
  return updated
}

/**
 * Marks every unread notification of the caller as read, resolved ones too. The answer's `count`
 * is not the badge (it also counts resolved ones), so it is not returned: callers fetch the badge
 * again, which `notifyNotificationsChanged` triggers.
 */
export async function markAllNotificationsRead(): Promise<void> {
  const response = await appFetch('/api/notifications/mark-all-read', { method: 'POST' })
  await ensureOk(response)
  notifyNotificationsChanged()
}

/**
 * Marks a notification read or unread, and when its `version` turns out to be old (412: it was
 * changed elsewhere meanwhile) reads it again and applies the wanted state once more. The wish is
 * idempotent, so nobody is asked: a notification that already has the wanted state is returned as
 * it is. Any other failure, and a second 412, is thrown.
 */
export async function setNotificationReadAgain(
  notification: AppNotification,
  read: boolean,
): Promise<AppNotification> {
  try {
    return await setNotificationRead(notification.id, notification.version, read)
  } catch (error: unknown) {
    if (!hasApiStatus(classifyFailure(error), 412)) throw error
    const fresh = await fetchNotification(notification.id)
    if ((fresh.readTime !== null) === read) {
      // Nothing to change, but the list and the badge may not have seen the other change yet.
      notifyNotificationsChanged()
      return fresh
    }
    return setNotificationRead(fresh.id, fresh.version, read)
  }
}
