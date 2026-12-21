import type { AppNotification, NotificationFilter } from '@/features/notifications/api/types.ts'

export interface NotificationSection {
  key: 'open' | 'messages' | 'resolved'
  title: string
  notifications: AppNotification[]
}

/**
 * Whether a notification belongs to a segment. `current`: an open technical problem (read or not)
 * or an unread message. `unread`: anything unread, resolved or not. `all`: everything.
 *
 * @example
 * isInFilter({ category: 'TECHNICAL', status: 'OPEN', readTime: '2026-12-20T09:00:00Z' }, 'current') // true
 * isInFilter({ category: 'TECHNICAL', status: 'RESOLVED', readTime: null }, 'current') // false
 */
export function isInFilter(
  notification: Pick<AppNotification, 'category' | 'status' | 'readTime'>,
  filter: NotificationFilter,
): boolean {
  if (filter === 'all') return true
  if (filter === 'unread') return notification.readTime === null
  return notification.category === 'TECHNICAL'
    ? notification.status === 'OPEN'
    : notification.readTime === null
}

// Latest occurrence first, then the highest id, as the API sorts.
function byLatest(a: AppNotification, b: AppNotification): number {
  return Date.parse(b.lastOccurredTime) - Date.parse(a.lastOccurredTime) || b.id - a.id
}

/**
 * Keeps what the filter shows and groups it: open problems, messages, then resolved problems. A
 * section with nothing in it is left out. Within a section the latest comes first.
 *
 * @example
 * sectionsOf(notifications, 'current').map((section) => section.title)
 * // ['Åpne problemer', 'Uleste meldinger']
 */
export function sectionsOf(
  notifications: AppNotification[],
  filter: NotificationFilter,
): NotificationSection[] {
  const shown = notifications.filter((item) => isInFilter(item, filter)).toSorted(byLatest)
  const sections: NotificationSection[] = [
    {
      key: 'open',
      title: 'Åpne problemer',
      notifications: shown.filter((n) => n.category === 'TECHNICAL' && n.status === 'OPEN'),
    },
    {
      key: 'messages',
      title: filter === 'current' ? 'Uleste meldinger' : 'Meldinger',
      notifications: shown.filter((n) => n.category === 'FUNCTIONAL'),
    },
    {
      key: 'resolved',
      title: 'Løste problemer',
      notifications: shown.filter((n) => n.category === 'TECHNICAL' && n.status === 'RESOLVED'),
    },
  ]
  return sections.filter((section) => section.notifications.length > 0)
}
