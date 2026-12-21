import { List, ListItem } from 'framework7-react'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import SeverityIcon from '@/features/notifications/components/SeverityIcon.tsx'
import {
  notificationDetail,
  notificationTitle,
} from '@/features/notifications/lib/notification-text.ts'
import '@/shared/ui/state-card.css'
import './NotificationRow.css'

// One notification as a card: the severity icon, the title with the time (and count) under it, a
// green dot while it is unread, and the chevron. It opens the detail.
export default function NotificationRow({
  notification,
  today,
}: {
  notification: AppNotification
  today: string
}) {
  return (
    <List strong inset outline={false} mediaList className="state-card notification-card">
      <ListItem
        chevronCenter
        link={`/varsler/${notification.id}/`}
        title={notificationTitle(notification)}
        footer={notificationDetail(notification, today)}
      >
        <span slot="media" className="notification-media">
          <SeverityIcon
            severity={notification.severity}
            resolved={notification.status === 'RESOLVED'}
          />
        </span>
        {notification.readTime === null && (
          <span slot="inner-end" className="notification-dot" role="img" aria-label="Ulest" />
        )}
      </ListItem>
    </List>
  )
}
