import type { Router } from 'framework7/types'
import NotificationsPage from '@/features/notifications/pages/NotificationsPage.tsx'
import NotificationDetailPage from '@/features/notifications/pages/NotificationDetailPage.tsx'

export const notificationsRoutes: Router.RouteParameters[] = [
  { path: '/varsler/', component: NotificationsPage },
  { path: '/varsler/:id/', component: NotificationDetailPage },
]
