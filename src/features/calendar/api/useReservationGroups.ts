import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchReservationGroups,
  useOnReservationsChanged,
  type ReservationList,
} from '@/features/reservations/index.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

export type ReservationGroupsState =
  | { status: 'loading' }
  | { status: 'ready'; groups: ReservationList }
  | { status: 'error' }

/**
 * Loads reservations in three groups: the ones in `range` (`from` inclusive, `to` exclusive,
 * `yyyy-MM-dd`), or every reservation when there is no range. Another range starts in `loading`.
 * `reload` fetches the current range again without showing `loading` (and does nothing while
 * disabled), also when it is an older `reload` function that is called. An answer for a range that
 * is no longer shown, or older than a newer request, is ignored.
 *
 * While `enabled` is false nothing is fetched and the state is `loading`; turning it off drops the
 * data and ignores an answer still on its way, so the next time it is on the data is fetched again.
 * Pass `false` for a view that is not shown.
 *
 * It also refetches (as `reload` does) when reservations change anywhere in the app, so a change
 * made from another tab shows up; while disabled that does nothing, the next time it is on it fetches.
 */
export function useReservationGroups(
  range?: { from: string; to: string },
  enabled = true,
): {
  state: ReservationGroupsState
  reload: () => Promise<void>
} {
  const from = range?.from
  const to = range?.to
  const key = `${from ?? ''}|${to ?? ''}`
  // The answer is kept with its range, so a range change shows `loading` without an effect.
  const [loaded, setLoaded] = useState<{ key: string; state: ReservationGroupsState }>()
  const latest = useRef(0)

  const run = useCallback(
    async (rangeFrom: string | undefined, rangeTo: string | undefined, rangeKey: string) => {
      const request = ++latest.current
      let state: ReservationGroupsState
      try {
        state = { status: 'ready', groups: await fetchReservationGroups(rangeFrom, rangeTo) }
      } catch (error: unknown) {
        // A stale answer is dropped whole: it must not run the failure handling either (a login
        // reload, a toast or an alert) for a request nobody waits for.
        if (request !== latest.current) return
        // A session or access problem is also handled for the whole app.
        state = { status: handleLoadFailure(error) }
      }
      if (request === latest.current) setLoaded({ key: rangeKey, state })
    },
    [],
  )

  // What is shown now, so an old `reload` function never fetches (and labels) another range, nor
  // fetches while disabled.
  const shown = useRef({ from, to, key, enabled })
  useEffect(() => {
    shown.current = { from, to, key, enabled }
  }, [from, to, key, enabled])

  const reload = useCallback(async () => {
    const { from: shownFrom, to: shownTo, key: shownKey, enabled: isEnabled } = shown.current
    if (isEnabled) await run(shownFrom, shownTo, shownKey)
  }, [run])

  // The counter is meant to be read live; a function keeps that clear of the cleanup-ref warning.
  const ignorePending = useCallback(() => {
    latest.current++
  }, [])

  useOnReservationsChanged(() => {
    void reload()
  })

  useEffect(() => {
    if (!enabled) return
    void run(from, to, key)
    return () => {
      // Disabled or another range: nothing still on its way may be shown, and old data goes.
      ignorePending()
      setLoaded(undefined)
    }
  }, [enabled, from, to, key, run, ignorePending])

  const state: ReservationGroupsState =
    enabled && loaded?.key === key ? loaded.state : { status: 'loading' }
  return { state, reload }
}
