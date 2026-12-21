import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import './NotificationRow.css'

// The icon only supports the text of the row; it never carries meaning alone, so it is hidden from
// assistive technology.
export default function SeverityIcon({ severity }: { severity: AppNotification['severity'] }) {
  const props = { size: 22, 'aria-hidden': true, className: `notification-severity-${severity}` }
  if (severity === 'ERROR') return <CircleAlert {...props} />
  if (severity === 'WARN') return <TriangleAlert {...props} />
  return <Info {...props} />
}
