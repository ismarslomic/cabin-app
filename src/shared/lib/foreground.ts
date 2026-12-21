import { useEffect, useRef } from 'react'

/**
 * Calls `onForeground` every time the page becomes visible again (the user switches back to the
 * tab or the installed app). Not on mount, where the component loads its data anyway, and not when
 * the page is hidden. Only `visibilitychange` is heard (not a page restored from the back/forward
 * cache, which an installed app does not use). Framework7 keeps pages mounted, so this is how data that can change while
 * the app is in the background is fetched again.
 *
 * @example
 * useOnForeground(() => {
 *   void reload()
 * })
 */
export function useOnForeground(onForeground: () => void): void {
  // The listener is added once; it calls whatever callback the last render passed.
  const latest = useRef(onForeground)
  useEffect(() => {
    latest.current = onForeground
  })
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') latest.current()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])
}
