import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCurrentYearStats, fetchLiveStats } from '@/features/home/api/stats-api.ts'
import type { CurrentYearStats, LiveStats } from '@/features/home/api/stats-api.ts'
import { useOnReservationsChanged } from '@/features/reservations/index.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

export type HomeStatsState =
  | { status: 'loading' }
  | { status: 'ready'; live: LiveStats; year: CurrentYearStats }
  | { status: 'error' }

/**
 * Loads the Home page data. `reload` fetches again without showing the loading state, which is
 * also what happens when reservations change anywhere in the app (the tab stays mounted). An
 * answer that is older than a newer request, or that comes after the page is gone, is ignored.
 */
export function useHomeStats(): { state: HomeStatsState; reload: () => Promise<void> } {
  const [state, setState] = useState<HomeStatsState>({ status: 'loading' })
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latest.current
    let next: HomeStatsState
    try {
      const [live, year] = await Promise.all([fetchLiveStats(), fetchCurrentYearStats()])
      next = { status: 'ready', live, year }
    } catch (error: unknown) {
      // A stale answer is dropped whole: it must not run the failure handling either (a login
      // reload, a toast or an alert) for a request nobody waits for.
      if (request !== latest.current) return
      // A session or access problem is also handled for the whole app.
      next = { status: handleLoadFailure(error) }
    }
    if (request === latest.current) setState(next)
  }, [])

  // The counter is meant to be read live; a function keeps that clear of the cleanup-ref warning.
  const ignorePending = useCallback(() => {
    latest.current++
  }, [])

  useOnReservationsChanged(() => {
    void reload()
  })

  useEffect(() => {
    void reload()
    return ignorePending
  }, [reload, ignorePending])

  return { state, reload }
}
