import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchNotifications } from '@/features/notifications/api/notifications-api.ts'
import type { AppNotification, NotificationFilter } from '@/features/notifications/api/types.ts'
import { useOnNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

export type NotificationsState =
  | { status: 'loading' }
  | { status: 'ready'; notifications: AppNotification[] }
  | { status: 'error' }

/**
 * Loads the notifications of the chosen filter. Another filter starts in `loading`. `reload`
 * fetches the current filter again without showing `loading`, which also happens when
 * notifications change anywhere in the app (the badge, another page); if that fetch fails the
 * state becomes `error`, as in the other data hooks. An answer for a filter that is no longer
 * shown, or older than a newer request, is ignored.
 */
export function useNotifications(filter: NotificationFilter): {
  state: NotificationsState
  reload: () => Promise<void>
} {
  // The answer is kept with its filter, so another filter never shows the answer of this one.
  const [loaded, setLoaded] = useState<{ filter: NotificationFilter; state: NotificationsState }>()
  const latest = useRef(0)

  const run = useCallback(async (forFilter: NotificationFilter) => {
    const request = ++latest.current
    let state: NotificationsState
    try {
      state = { status: 'ready', notifications: await fetchNotifications(forFilter) }
    } catch (error: unknown) {
      // A stale answer is dropped whole: it must not run the failure handling either.
      if (request !== latest.current) return
      state = { status: handleLoadFailure(error) }
    }
    if (request === latest.current) setLoaded({ filter: forFilter, state })
  }, [])

  // What is shown now, so an old `reload` function never fetches another filter.
  const shown = useRef(filter)
  useEffect(() => {
    shown.current = filter
  }, [filter])

  const reload = useCallback(() => run(shown.current), [run])

  // The counter is meant to be read live; a function keeps that clear of the cleanup-ref warning.
  const ignorePending = useCallback(() => {
    latest.current++
  }, [])

  useOnNotificationsChanged(() => {
    void reload()
  })

  useEffect(() => {
    void run(filter)
    return () => {
      // Another filter or the page is gone: nothing still on its way may be shown.
      ignorePending()
      setLoaded(undefined)
    }
  }, [filter, run, ignorePending])

  const state: NotificationsState = loaded?.filter === filter ? loaded.state : { status: 'loading' }
  return { state, reload }
}
