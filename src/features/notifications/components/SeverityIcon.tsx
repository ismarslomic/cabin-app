import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import './SeverityIcon.css'

const NAMES = { INFO: 'Info', WARN: 'Advarsel', ERROR: 'Feil' } as const

// The severity of a notification. A resolved one keeps its icon but turns gray, so the original
// severity is still readable while the problem no longer stands out. The name is for tests; the
// title next to it says what the notification is.
export default function SeverityIcon({
  severity,
  resolved,
}: {
  severity: AppNotification['severity']
  resolved: boolean
}) {
  const props = {
    size: 24,
    role: 'img',
    'aria-label': NAMES[severity],
    className: resolved ? 'notification-severity-resolved' : `notification-severity-${severity}`,
  }
  if (severity === 'ERROR') return <CircleAlert {...props} />
  if (severity === 'WARN') return <TriangleAlert {...props} />
  return <Info {...props} />
}
