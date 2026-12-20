import type { AppNotification, NotificationFilter } from '@/features/notifications/api/types.ts'
import { notifyNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { ensureOk } from '@/shared/lib/api-error.ts'
import { appFetch } from '@/shared/lib/http.ts'

const JSON_HEADERS = { Accept: 'application/json' }

/**
 * The caller's notifications, latest first (the API default of 100, no paging). `unread` asks for
 * the ones that are unread and still open, which is what the unread badge counts; `all` also
 * returns read and resolved ones.
 */
export async function fetchNotifications(filter: NotificationFilter): Promise<AppNotification[]> {
  const query = filter === 'unread' ? '?read=false&status=OPEN' : ''
  const response = await appFetch(`/api/notifications${query}`, { headers: JSON_HEADERS })
  await ensureOk(response)
  return (await response.json()) as AppNotification[]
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
