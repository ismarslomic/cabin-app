import type { Router } from 'framework7/types'
import NotificationDetailPage from '@/features/notifications/pages/NotificationDetailPage.tsx'

export const notificationsRoutes: Router.RouteParameters[] = [
  { path: '/varsler/:id/', component: NotificationDetailPage },
]
