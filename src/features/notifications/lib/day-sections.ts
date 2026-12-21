import type { AppNotification } from '@/features/notifications/api/types.ts'
import { relativeDayLabel } from '@/shared/lib/dates.ts'
import { instantToOslo } from '@/shared/lib/times.ts'

export interface DaySection {
  /** The Oslo day of `lastOccurredTime`, `yyyy-MM-dd`. */
  date: string
  /** "I dag", "I går" or the date. */
  label: string
  notifications: AppNotification[]
}

/**
 * Groups notifications by the Oslo day of their last occurrence, keeping the order they came in
 * (latest first, as the API sorts them).
 *
 * @example
 * daySectionsOf([notification], '2026-12-20') // [{ date: '2026-12-20', label: 'I dag', notifications: [...] }]
 */
export function daySectionsOf(notifications: AppNotification[], today: string): DaySection[] {
  const sections: DaySection[] = []
  for (const item of notifications) {
    const { date } = instantToOslo(item.lastOccurredTime)
    const last = sections.at(-1)
    if (last?.date === date) last.notifications.push(item)
    else sections.push({ date, label: relativeDayLabel(date, today), notifications: [item] })
  }
  return sections
}
