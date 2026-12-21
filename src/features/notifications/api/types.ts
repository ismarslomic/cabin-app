import type { components } from '@/shared/api/schema.ts'

// Not `Notification`: that is the name of a browser type.
export type AppNotification = components['schemas']['NotificationResponse']

/**
 * Which notifications a list shows: the ones that need attention now (open technical problems and
 * unread messages), every unread one, or every one of the caller.
 */
export type NotificationFilter = 'current' | 'unread' | 'all'
