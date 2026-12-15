import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { loadGuests } from '@/features/reservations/api/guests-api.ts'
import { useOnGuestsChanged } from '@/features/reservations/events/guests-changed.ts'
import { fetchReservations, getReservation } from '@/features/reservations/api/reservations-api.ts'
import type { Guest, Reservation } from '@/features/reservations/api/types.ts'
import { maxDate } from '@/features/reservations/lib/period.ts'
import { classifyFailure, hasApiStatus } from '@/shared/lib/api-error.ts'
import { addDays } from '@/shared/lib/dates.ts'
import { handleCommonFailure, handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

export type ReservationFlowData =
  | { status: 'loading' }
  | { status: 'error' }
  /** The reservation to edit does not exist (any more). */
  | { status: 'gone' }
  | {
      status: 'ready'
      /** The booked days: for an edit without the reservation itself. */
      reservations: Reservation[]
      guests: Guest[]
      /** The reservation to edit, with its `version`; only when the hook got a `reservationId`. */
      reservation?: Reservation
    }

async function load(
  today: string,
  reservationId: string | undefined,
): Promise<ReservationFlowData> {
  // `to` is exclusive: the day after the last date the picker allows.
  const to = addDays(maxDate(today), 1)
  if (reservationId === undefined) {
    const [reservations, guests] = await Promise.all([fetchReservations(today, to), loadGuests()])
    return { status: 'ready', reservations, guests }
  }

  // The reservation first: it may have started before today, and its start decides how far back the
  // booked days go. The guests load meanwhile. A 404 here means it is gone; on the list it is an error.
  const [reservation, guests] = await Promise.all([
    getReservation(reservationId).catch((error: unknown) => {
      if (hasApiStatus(classifyFailure(error), 404)) return null
      throw error
    }),
    loadGuests(),
  ])
  if (reservation === null) return { status: 'gone' }
  const { startDate } = reservation
  const others = await fetchReservations(startDate < today ? startDate : today, to)
  return {
    status: 'ready',
    reservations: others.filter((other) => other.id !== reservation.id),
    guests,
    reservation,
  }
}

/**
 * What the flow needs when it opens: the coming reservations, to show booked days, from `today`
 * (the same day the flow uses for its quick picks), and all guests. With a `reservationId` (an
 * edit) it also loads that reservation by id, always fresh, and leaves it out of the booked days;
 * the booked days then start at its first day if that is before today. `reload` is the retry after
 * an error. When a guest is registered anywhere in the app, the guest list is loaded again without
 * the loading state (the draft stays); an answer that is older than a newer request is ignored. A
 * session or access problem is handled for the whole app; `onForbiddenDismissed` runs when the user
 * has read the no-access alert.
 */
export function useReservationFlowData(
  today: string,
  onForbiddenDismissed: () => void,
  reservationId?: string,
) {
  const [data, setData] = useState<ReservationFlowData>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const handleFailure = useEffectEvent((error: unknown) =>
    handleLoadFailure(error, { onForbiddenDismissed }),
  )

  useEffect(() => {
    let active = true
    void load(today, reservationId)
      .then((loaded) => {
        if (active) setData(loaded)
      })
      .catch((error: unknown) => {
        if (!active) return
        // The page may be reloading for the login; otherwise an error with a retry (behind the alert).
        setData({ status: handleFailure(error) })
      })
    return () => {
      active = false
    }
  }, [today, reservationId, attempt])

  // Only the guests, silently: the form is open and must keep its draft, and an edit keeps the
  // reservation and its version.
  const latestGuests = useRef(0)
  // An effect event cannot be called from the callback below, so the latest handler sits in a ref.
  const forbiddenDismissed = useRef(onForbiddenDismissed)
  useEffect(() => {
    forbiddenDismissed.current = onForbiddenDismissed
  })
  const reloadGuests = useCallback(async () => {
    const request = ++latestGuests.current
    try {
      const guests = await loadGuests()
      if (request !== latestGuests.current) return
      setData((current) => (current.status === 'ready' ? { ...current, guests } : current))
    } catch (error: unknown) {
      // The old list stays; a session or access problem is still handled for the whole app.
      if (request === latestGuests.current) {
        // A registered guest that never shows up must not go unnoticed: tell about the network.
        handleCommonFailure(classifyFailure(error), {
          networkToast: true,
          onForbiddenDismissed: () => forbiddenDismissed.current(),
        })
      }
    }
  }, [])
  useOnGuestsChanged(() => {
    void reloadGuests()
  })
  // The counter is meant to be read live; a function keeps that clear of the cleanup-ref warning.
  const ignorePendingGuests = useCallback(() => {
    latestGuests.current++
  }, [])
  useEffect(() => ignorePendingGuests, [ignorePendingGuests])

  const reload = useCallback(() => {
    setData({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { data, reload }
}
