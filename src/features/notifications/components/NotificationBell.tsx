import { Badge, Link } from 'framework7-react'
import { Bell } from 'lucide-react'
import {
  useKeepUnreadCountFresh,
  useUnreadBadge,
} from '@/features/notifications/api/unread-badge.ts'
import { useProfile } from '@/features/profile/index.ts'
import './NotificationBell.css'

const MAX_SHOWN = 99

// The bell in the navbar of Home: opens the list, with the number of unread notifications. Nothing
// is shown, and nothing is asked of the API, until the profile is ready. Show it in one place only:
// it keeps the shared count fresh.
export default function NotificationBell() {
  const { status } = useProfile()
  const ready = status === 'ready'
  useKeepUnreadCountFresh(ready)
  const { count } = useUnreadBadge()
  if (!ready) return null

  const shown = count === undefined || count === 0 ? undefined : count
  const name = shown === undefined ? 'Varsler' : `Varsler, ${shown} uleste`
  return (
    <Link href="/varsler/" aria-label={name} className="notification-bell-link">
      <Bell size={24} aria-hidden="true" />
      {shown !== undefined && (
        <Badge color="red" className="notification-bell-badge" aria-hidden="true">
          {shown > MAX_SHOWN ? `${MAX_SHOWN}+` : shown}
        </Badge>
      )}
    </Link>
  )
}
