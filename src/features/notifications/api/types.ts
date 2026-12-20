import type { components } from '@/shared/api/schema.ts'

// Not `Notification`: that is the name of a browser type.
export type AppNotification = components['schemas']['NotificationResponse']

/** Which notifications a list shows: every one of the caller, or the unread ones still open. */
export type NotificationFilter = 'all' | 'unread'
