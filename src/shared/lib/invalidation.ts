import { useEffect, useRef, useSyncExternalStore } from 'react'

/**
 * "This data changed somewhere": a counter per topic, so a page that did not make the change can
 * fetch again. Framework7 keeps every tab's page mounted, so a page loads its data once and would
 * never see a change made from another tab. The code that changes the data calls `invalidate` once
 * it succeeded; every page that shows the data calls `useOnInvalidation` with its refetch. A topic
 * is a plain string owned by one feature (it exports a named wrapper around these functions), so no
 * page types the string.
 */

const versions = new Map<string, number>()
const listeners = new Set<() => void>()

/**
 * Says that the data of a topic changed: the counter of every `useInvalidation(topic)` moves.
 *
 * @example
 * invalidate('reservations') // pages showing reservations refetch
 */
export function invalidate(topic: string): void {
  versions.set(topic, (versions.get(topic) ?? 0) + 1)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The counter of a topic (0 until the first `invalidate`). Its value means nothing by itself, only
 * that it moved; most callers want `useOnInvalidation`.
 *
 * @example
 * const version = useInvalidation('reservations')
 */
export function useInvalidation(topic: string): number {
  return useSyncExternalStore(subscribe, () => versions.get(topic) ?? 0)
}

/**
 * Calls `onChange` every time the topic is invalidated after this component mounted (not on mount,
 * where the component loads its data anyway). `onChange` is the component's silent refetch.
 *
 * @example
 * useOnInvalidation('reservations', reload)
 */
export function useOnInvalidation(topic: string, onChange: () => void): void {
  const version = useInvalidation(topic)
  const seen = useRef(version)
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  useEffect(() => {
    if (seen.current === version) return
    seen.current = version
    latest.current()
  }, [version])
}

/** Forgets every counter; for tests that must not see the ones of an earlier test. */
export function resetInvalidations(): void {
  versions.clear()
}
