import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchNotification,
  setNotificationReadAgain,
} from '@/features/notifications/api/notifications-api.ts'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import {
  notifyNotificationsChanged,
  useOnNotificationsChanged,
} from '@/features/notifications/events/notifications-changed.ts'
import { classifyFailure, hasApiStatus } from '@/shared/lib/api-error.ts'
import { handleCommonFailure, handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

export type NotificationState =
  | { status: 'loading' }
  | { status: 'ready'; notification: AppNotification }
  | { status: 'notFound' }
  | { status: 'error' }

/**
 * Loads one notification and marks it read when the page is opened (once per opening, also when it
 * is unread again later because the user chose so). `toggleRead` flips the read state; `markFailed`
 * says that the last tap failed (shown inline). A `404` anywhere means the notification is gone
 * (`notFound`). `reload` fetches again without `loading`, which also happens when notifications
 * change anywhere in the app. An answer older than a newer request, or after the page is gone, is
 * ignored.
 */
export function useNotification(id: number): {
  state: NotificationState
  reload: () => Promise<void>
  toggleRead: () => Promise<void>
  busy: boolean
  markFailed: boolean
} {
  const [state, setState] = useState<NotificationState>({ status: 'loading' })
  const [busy, setBusy] = useState(false)
  const [markFailed, setMarkFailed] = useState(false)
  const latest = useRef(0)
  const alive = useRef(true)
  // Set by the first answer: the automatic mark as read happens once per opening.
  const opened = useRef(false)
  const current = useRef<AppNotification>(undefined)
  // The notification is gone: the change that says so must not make this page fetch it again.
  const gone = useRef(false)

  // Applies a change of the read state. `quiet` is for the automatic one: a failure other than
  // the common ones (login, no access) and "gone" is not shown, the toggle is there to try again.
  const changeRead = useCallback(async (item: AppNotification, read: boolean, quiet: boolean) => {
    if (!quiet) {
      setBusy(true)
      setMarkFailed(false)
    }
    try {
      const updated = await setNotificationReadAgain(item, read)
      if (!alive.current) return
      // The next tap must see this `version`. A reload that answers with an older one is dropped
      // in `reload`, so it cannot bring the old state back.
      current.current = updated
      gone.current = false
      setState({ status: 'ready', notification: updated })
    } catch (error: unknown) {
      if (!alive.current) return
      const failure = classifyFailure(error)
      if (hasApiStatus(failure, 404)) {
        gone.current = true
        current.current = undefined
        setState({ status: 'notFound' })
        // A 404 is a change too: the list still shows it, fetches again and drops it.
        notifyNotificationsChanged()
      } else if (!handleCommonFailure(failure) && !quiet) {
        setMarkFailed(true)
      }
    } finally {
      if (alive.current && !quiet) setBusy(false)
    }
  }, [])

  const reload = useCallback(async () => {
    const request = ++latest.current
    let next: NotificationState
    try {
      next = { status: 'ready', notification: await fetchNotification(id) }
    } catch (error: unknown) {
      // A stale answer is dropped whole: it must not run the failure handling either.
      if (request !== latest.current) return
      if (hasApiStatus(classifyFailure(error), 404)) {
        next = { status: 'notFound' }
        gone.current = true
        // The list may still show it: it fetches again and drops it.
        notifyNotificationsChanged()
      } else {
        // Not known to be gone any more (the answer was not a 404): changes are followed again.
        gone.current = false
        next = { status: handleLoadFailure(error) }
      }
    }
    if (request !== latest.current) return
    // An answer older than what a tap has just set (a reload that was on its way meanwhile) is
    // not newer information: the notification's `version` only goes up.
    const known = current.current
    if (next.status === 'ready' && known && next.notification.version < known.version) return
    setState(next)
    if (next.status !== 'ready') current.current = undefined
    if (next.status === 'ready') {
      gone.current = false
      current.current = next.notification
      if (!opened.current) {
        opened.current = true
        if (next.notification.readTime === null) void changeRead(next.notification, true, true)
      }
    }
  }, [id, changeRead])

  const toggleRead = useCallback(async () => {
    const item = current.current
    if (!item) return
    await changeRead(item, item.readTime === null, false)
  }, [changeRead])

  useEffect(() => {
    if (state.status === 'ready') current.current = state.notification
  }, [state])

  useOnNotificationsChanged(() => {
    if (!gone.current) void reload()
  })

  // The counter is meant to be read live; a function keeps that clear of the cleanup-ref warning.
  const ignorePending = useCallback(() => {
    latest.current++
    alive.current = false
  }, [])

  useEffect(() => {
    alive.current = true
    void reload()
    return ignorePending
  }, [reload, ignorePending])

  return { state, reload, toggleRead, busy, markFailed }
}
