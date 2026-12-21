import { ListItem } from 'framework7-react'
import SeverityIcon from '@/features/notifications/components/SeverityIcon.tsx'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import { instantToOslo } from '@/shared/lib/times.ts'
import './NotificationRow.css'

// One notification in the list: the message, its state ("Ulest", "Løst"), the time of the last
// occurrence and how many times it happened (only when more than once). It opens the detail.
export default function NotificationRow({ notification }: { notification: AppNotification }) {
  const unread = notification.readTime === null
  const resolved = notification.status === 'RESOLVED'
  return (
    <ListItem
      link={`/varsler/${notification.id}/`}
      className="notification-row"
      title={notification.message}
    >
      <span slot="media">
        <SeverityIcon severity={notification.severity} />
      </span>
      <span slot="after">
        {unread && (
          <span className="notification-label-unread">
            <span className="notification-dot" aria-hidden="true" />
            Ulest
          </span>
        )}
        {unread && resolved && ' '}
        {resolved && <span className="notification-label-resolved">Løst</span>}
      </span>
      <span slot="footer">
        <span>{instantToOslo(notification.lastOccurredTime).time}</span>
        {notification.occurrenceCount > 1 && <span>{notification.occurrenceCount} ganger</span>}
      </span>
    </ListItem>
  )
}
