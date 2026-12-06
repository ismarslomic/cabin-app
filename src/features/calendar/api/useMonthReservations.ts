import { useReservationGroups } from '@/features/calendar/api/useReservationGroups.ts'
import { monthWindow } from '@/shared/lib/dates.ts'

/**
 * Loads the reservations of a month in three groups. `month` is its first day (`yyyy-MM-01`):
 * another string means another request. See `useReservationGroups` for `loading`, `reload`, late
 * answers and `enabled`.
 */
export function useMonthReservations(month: string, enabled = true) {
  return useReservationGroups(monthWindow(month), enabled)
}
