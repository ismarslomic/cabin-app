import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchReservationGroups, type ReservationList } from '@/features/reservations/index.ts'
import { monthWindow } from '@/shared/lib/dates.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

export type MonthReservationsState =
  | { status: 'loading' }
  | { status: 'ready'; groups: ReservationList }
  | { status: 'error' }

async function load(month: string): Promise<MonthReservationsState> {
  try {
    const { from, to } = monthWindow(month)
    return { status: 'ready', groups: await fetchReservationGroups(from, to) }
  } catch (error: unknown) {
    // A session or access problem is also handled for the whole app.
    return { status: handleLoadFailure(error) }
  }
}

/**
 * Loads the reservations of a month in three groups. `month` is its first day (`yyyy-MM-01`):
 * another string means another request. Another month starts in `loading`. `reload` fetches the
 * same month again without showing `loading`. An answer for a month that is no longer shown (or
 * older than a newer request) is ignored.
 */
export function useMonthReservations(month: string): {
  state: MonthReservationsState
  reload: () => Promise<void>
} {
  // The answer is kept with its month, so a month change shows `loading` without an effect.
  const [loaded, setLoaded] = useState<{ month: string; state: MonthReservationsState }>()
  const latest = useRef(0)

  const fetchMonth = useCallback(async () => {
    const request = ++latest.current
    const state = await load(month)
    if (request === latest.current) setLoaded({ month, state })
  }, [month])

  useEffect(() => {
    void fetchMonth()
  }, [fetchMonth])

  const state: MonthReservationsState =
    loaded?.month === month ? loaded.state : { status: 'loading' }
  return { state, reload: fetchMonth }
}
