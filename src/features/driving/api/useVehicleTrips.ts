import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchVehicleTrips, type VehicleTrips } from '@/features/driving/api/vehicle-trips-api.ts'
import {
  dropYearsExcept,
  storeYearTrips,
  useYearTrips,
} from '@/features/driving/api/vehicle-trips-store.ts'
import { useOnReservationsChanged } from '@/features/reservations/index.ts'
import { classifyFailure } from '@/shared/lib/api-error.ts'
import { handleCommonFailure } from '@/shared/ui/failure-feedback.ts'

export type VehicleTripsState =
  | { status: 'loading' }
  | { status: 'ready'; trips: VehicleTrips }
  | { status: 'error' }

/**
 * Loads the vehicle trips of `year` into the shared per-year store. Another year starts in
 * `loading` (the other years are dropped). `reload` fetches again for the year on show and is also
 * what retry and pull-to-refresh call; after a failure it goes back to `loading`. The answer stays
 * on show while a reload runs, and a failed reload keeps it (the list may be a little old, which is
 * better than an error over good data) and tells a network failure with a toast. It reloads silently when reservations change anywhere in
 * the app, because trips belong to reservations. An answer for another year, or older than a newer
 * request, or that comes after unmount, is ignored.
 */
export function useVehicleTrips(year: number): {
  state: VehicleTripsState
  reload: () => Promise<void>
} {
  const trips = useYearTrips(year)
  // The year whose load failed last; it only counts while there is nothing to show for that year.
  const [failedYear, setFailedYear] = useState<number>()
  // A failure belongs to the year it happened in: another year starts clean, and so does a return
  // to this one (adjusted while rendering, as React recommends, not in an effect).
  const [seenYear, setSeenYear] = useState(year)
  if (seenYear !== year) {
    setSeenYear(year)
    setFailedYear(undefined)
  }
  const latest = useRef(0)
  // Whether an answer is on show, read live by `run` when a load fails.
  const hasTrips = useRef(trips !== undefined)
  useEffect(() => {
    hasTrips.current = trips !== undefined
  }, [trips])

  const run = useCallback(async (target: number) => {
    const request = ++latest.current
    // 'handled': the app dealt with it (a login reload), there is nothing to show or to mark.
    let outcome: VehicleTrips | 'failed' | 'handled'
    try {
      outcome = await fetchVehicleTrips(target)
    } catch (error: unknown) {
      // A stale answer is dropped whole: it must not run the failure handling either (a login
      // reload, a toast or an alert) for a request nobody waits for.
      if (request !== latest.current) return
      // A session or access problem is also handled for the whole app. With an answer on show a
      // network failure is a toast (the old answer stays, so there is no error screen to tell it).
      const failure = classifyFailure(error)
      const handled = handleCommonFailure(failure, { networkToast: hasTrips.current })
      outcome = failure.kind === 'session' && handled ? 'handled' : 'failed'
    }
    if (request !== latest.current || outcome === 'handled') return
    if (outcome !== 'failed') storeYearTrips(target, outcome)
    setFailedYear(outcome === 'failed' ? target : undefined)
  }, [])

  // What is shown now, so an old `reload` function never fetches another year.
  const shown = useRef(year)
  useEffect(() => {
    shown.current = year
  }, [year])

  const reload = useCallback(async () => {
    setFailedYear(undefined)
    await run(shown.current)
  }, [run])

  // The counter is meant to be read live; a function keeps that clear of the cleanup-ref warning.
  const ignorePending = useCallback(() => {
    latest.current++
  }, [])

  useOnReservationsChanged(() => {
    void run(shown.current)
  })

  useEffect(() => {
    // The store keeps the year on show only. The list and the visit page of a visit are mounted
    // together and show the same year, so they do not drop each other's data.
    dropYearsExcept(year)
    void run(year)
    return ignorePending
  }, [year, run, ignorePending])

  if (trips) return { state: { status: 'ready', trips }, reload }
  return { state: failedYear === year ? { status: 'error' } : { status: 'loading' }, reload }
}
