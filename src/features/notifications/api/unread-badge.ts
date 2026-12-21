import { useEffect, useSyncExternalStore } from 'react'
import { fetchUnreadCount } from '@/features/notifications/api/notifications-api.ts'
import { useOnNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { useOnForeground } from '@/shared/lib/foreground.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

// One shared copy of the unread count, so the bell and Home see one number and one request. The
// count is `undefined` until the first answer; a failed reload keeps the number it had (the badge
// is a background request that nobody waits for: no toast, no error state).
let count: number | undefined
let active = false
let latest = 0
const listeners = new Set<() => void>()

function setCount(next: number | undefined) {
  if (count === next) return
  count = next
  listeners.forEach((listener) => {
    listener()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

async function load(): Promise<void> {
  // Nothing is asked while the bell is not shown (no profile yet, or it failed): the API would
  // answer 403 for someone with no role.
  if (!active) return
  const request = ++latest
  try {
    const next = await fetchUnreadCount()
    if (request === latest) setCount(next)
  } catch (error: unknown) {
    // A stale answer is dropped whole: it must not run the failure handling either.
    if (request === latest) handleLoadFailure(error)
  }
}

/**
 * The unread count for the bell (`undefined` until known) and `reload`, which fetches it again
 * silently (Home calls it from its pull-to-refresh). It has no side effects of its own: the one
 * component that shows the badge calls `useKeepUnreadCountFresh`. `reload` does nothing while
 * that component is not mounted. The count is `undefined` again once it is unmounted.
 */
export function useUnreadBadge(): { count: number | undefined; reload: () => Promise<void> } {
  const current = useSyncExternalStore(subscribe, () => count)
  return { count: current, reload: load }
}

/**
 * Keeps the unread count fresh while `enabled`: fetches it when enabled, when the app comes back
 * to the foreground (Framework7 keeps pages mounted, so mounting happens once) and when
 * notifications change anywhere in the app. Pass `enabled` only once the profile is ready, so no
 * request is made for someone the API would answer 403. Call it from one component only (a second
 * one would double the requests, and its cleanup would turn the first one off).
 */
export function useKeepUnreadCountFresh(enabled: boolean): void {
  useEffect(() => {
    active = enabled
    if (!enabled) return
    void load()
    return () => {
      active = false
      // An answer still on its way must not be shown after the bell is gone, and the number it
      // would have replaced is no longer known to be right.
      latest++
      setCount(undefined)
    }
  }, [enabled])
  useOnForeground(() => {
    void load()
  })
  useOnNotificationsChanged(() => {
    void load()
  })
}

/** For tests: forget the shared count and any request on its way. */
export function resetUnreadBadge(): void {
  count = undefined
  active = false
  latest++
}
