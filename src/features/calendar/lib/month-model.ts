import type { Reservation, ReservationList } from '@/features/reservations/index.ts'
import { currentStatusText, nextStatusText } from '@/features/reservations/index.ts'
import {
  addDays,
  fromIsoDate,
  isDateWithin,
  nightsBetween,
  nightsLabel,
} from '@/shared/lib/dates.ts'

/**
 * Pure models for the month view: the cards under the grid and the stays drawn in it. The state
 * of a reservation comes from the group the API put it in, never from client date rules.
 */

/** The state of a stay: green current, blue next (every future stay), gray previous. */
export type StayKind = 'current' | 'next' | 'past'

export interface MonthCard {
  reservation: Reservation
  kind: StayKind
  title: string
  statusText: string
}

/** A stay as drawn in the grid; `endDate` is already cut by the shared-day rule (see `stays`). */
export interface Stay {
  reservationId: string
  startDate: string
  endDate: string
  kind: StayKind
}

/** One entry of Framework7's `rangesClasses`; `date`, `from` and `to` are local-time dates. */
export interface RangeClassEntry {
  cssClass: string
  range: { date: Date } | { from: Date; to: Date }
}

const TITLES: Record<StayKind, string> = {
  current: 'Gjeldende besøk',
  next: 'Neste besøk',
  past: 'Tidligere besøk',
}

interface Classified {
  reservation: Reservation
  kind: StayKind
}

// Every reservation of the answer with its state, chronological by start date (then id).
function classified({
  previousReservations,
  currentReservations,
  nextReservations,
}: ReservationList): Classified[] {
  const all: Classified[] = [
    ...previousReservations.map((reservation) => ({ reservation, kind: 'past' as const })),
    ...currentReservations.map((reservation) => ({ reservation, kind: 'current' as const })),
    ...nextReservations.map((reservation) => ({ reservation, kind: 'next' as const })),
  ]
  return all.sort(
    (a, b) =>
      a.reservation.startDate.localeCompare(b.reservation.startDate) ||
      a.reservation.id.localeCompare(b.reservation.id),
  )
}

function statusTextOf({ reservation, kind }: Classified): string {
  switch (kind) {
    case 'current':
      return currentStatusText(reservation.remainingNights)
    case 'next':
      return nextStatusText(reservation.daysUntil)
    case 'past':
      return nightsLabel(nightsBetween(reservation.startDate, reservation.endDate))
  }
}

/**
 * The cards under the grid: one flat chronological list, each with its state color kind, title and
 * status line. A next card says only how far away it is; a past card says how many nights it was.
 *
 * @example
 * cardsOf(groups)[0] // { reservation, kind: 'past', title: 'Tidligere besøk', statusText: '2 netter' }
 */
export function cardsOf(groups: ReservationList): MonthCard[] {
  return classified(groups).map((item) => ({
    reservation: item.reservation,
    kind: item.kind,
    title: TITLES[item.kind],
    statusText: statusTextOf(item),
  }))
}

/**
 * The stays to draw. On a day where one stay ends and the next starts, the later stay owns the day:
 * the earlier one ends a day early. A stay cut to zero days is left out (its card still shows).
 *
 * @example
 * // 3-5 Dec and 5-7 Dec: the first is drawn 3-4 Dec, the second 5-7 Dec
 */
export function stays(groups: ReservationList): Stay[] {
  const sorted = classified(groups)
  const result: Stay[] = []
  // Each stay is compared with the next one only: the API does not let reservations overlap, they
  // can at most share the check-out day of one and the check-in day of the next.
  sorted.forEach(({ reservation, kind }, index) => {
    const later = sorted[index + 1]?.reservation
    const endDate =
      later && later.startDate <= reservation.endDate
        ? addDays(later.startDate, -1)
        : reservation.endDate
    if (endDate >= reservation.startDate) {
      result.push({
        reservationId: reservation.id,
        startDate: reservation.startDate,
        endDate,
        kind,
      })
    }
  })
  return result
}

/**
 * Framework7 `rangesClasses` for the stays: its own range classes make a continuous pill (a left
 * cap on the first day, `range` for the days between, a right cap on the last day), all with
 * `cabin-day-<kind>` for the color. A one-day stay gets `cabin-day-single` instead, which F7 has
 * no class for. Dates are local time (never `toISOString()`, which shifts them a day back).
 *
 * @example
 * rangesClasses([{ reservationId: 'r1', startDate: '2026-12-03', endDate: '2026-12-05', kind: 'next' }])
 * // left on 3 Dec, range on 4 Dec, right on 5 Dec
 */
export function rangesClasses(items: Stay[]): RangeClassEntry[] {
  return items.flatMap(({ startDate, endDate, kind }) => {
    const color = `cabin-day-${kind}`
    if (startDate === endDate) {
      return [{ cssClass: `${color} cabin-day-single`, range: { date: fromIsoDate(startDate) } }]
    }
    const entries: RangeClassEntry[] = [
      { cssClass: `calendar-day-selected-left ${color}`, range: { date: fromIsoDate(startDate) } },
    ]
    const firstBetween = addDays(startDate, 1)
    const lastBetween = addDays(endDate, -1)
    if (firstBetween <= lastBetween) {
      entries.push({
        cssClass: `calendar-day-selected-range ${color}`,
        range: { from: fromIsoDate(firstBetween), to: fromIsoDate(lastBetween) },
      })
    }
    entries.push({
      cssClass: `calendar-day-selected-right ${color}`,
      range: { date: fromIsoDate(endDate) },
    })
    return entries
  })
}

/**
 * The reservation a tap on a day belongs to, or undefined when the day is in no drawn stay.
 * The stays already give a shared day to the later stay.
 *
 * @example
 * stayOnDay(items, '2026-12-04') // 'r1'
 */
export function stayOnDay(items: Stay[], day: string): string | undefined {
  return items.find((stay) => isDateWithin(day, stay.startDate, stay.endDate))?.reservationId
}
