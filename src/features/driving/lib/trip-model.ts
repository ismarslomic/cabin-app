import type { TripLeg, TripStop, TripVisit } from '@/features/driving/api/vehicle-trips-api.ts'
import { formatDuration } from '@/shared/lib/duration.ts'
import { instantToOslo } from '@/shared/lib/times.ts'

const VISIT_STATE: Record<TripVisit['status'], { label: string; className: string }> = {
  ONGOING: { label: 'Gjeldende besøk', className: 'state-card-current' },
  UPCOMING: { label: 'Neste besøk', className: 'state-card-next' },
  COMPLETED: { label: 'Tidligere besøk', className: 'state-card-past' },
}

/**
 * The title and the state color class (`state-card.css`) of a visit, the same as on a reservation
 * card in the Kalender tab.
 *
 * @example
 * visitState('COMPLETED') // { label: 'Tidligere besøk', className: 'state-card-past' }
 */
export function visitState(status: TripVisit['status']): { label: string; className: string } {
  return VISIT_STATE[status]
}

export const UNKNOWN_PLACE = 'Ukjent sted'

/** A city name, or "Ukjent sted" when the API has none. */
export function placeName(city: string | null | undefined): string {
  return city ?? UNKNOWN_PLACE
}

/**
 * "A → B" for a leg: a missing city is written as "Ukjent sted".
 *
 * @example
 * legRoute('Oslo', null) // 'Oslo → Ukjent sted'
 */
export function legRoute(start: string | null | undefined, end: string | null | undefined): string {
  return `${placeName(start)} → ${placeName(end)}`
}

/**
 * The route of a whole group: "A → B" when both cities are known, only the known one when one is
 * missing (an arrow to nowhere says nothing), and nothing when neither is.
 *
 * @example
 * groupRoute('Oslo', 'Lillehammer') // 'Oslo → Lillehammer'
 * groupRoute('Oslo', null) // 'Oslo'
 * groupRoute(null, undefined) // undefined
 */
export function groupRoute(
  start: string | null | undefined,
  end: string | null | undefined,
): string | undefined {
  if (start && end) return `${start} → ${end}`
  return start ?? end ?? undefined
}

/**
 * "1 tur", "6 turer".
 *
 * @example
 * tripCountText(1) // '1 tur'
 * tripCountText(6) // '6 turer'
 */
export function tripCountText(count: number): string {
  return count === 1 ? '1 tur' : `${count} turer`
}

/**
 * The header line of a trip to or from the cabin: each end with its city and the time of day (Oslo
 * time), and the driving time: `{ route: 'Oslo 15:07 → Ullsåk 18:26', duration: '3 t 20 min' }`.
 * They are apart because the page shows the route under the title and the duration at the end of
 * the header. The times are the
 * start of the earliest leg and the end of the latest. A missing city leaves only the time on that
 * side. Without legs there are no times, and the route is only the cities (`groupRoute`, no
 * duration). Only the time of day is shown: a trip across midnight reads "23:00 → 01:00", which is
 * clear enough for a header. The driving time is the group's own, as the API gives it, not arrival
 * minus departure (stops do not count).
 *
 * @example
 * groupHeaderLine({
 *   startCity: 'Oslo',
 *   endCity: 'Ullsåk',
 *   drivingMinutes: 200,
 *   trips: [{ startTime: '2026-12-04T14:07:00Z', endTime: '2026-12-04T17:26:00Z' }],
 * }) // { route: 'Oslo 15:07 → Ullsåk 18:26', duration: '3 t 20 min' }
 */
export function groupHeaderLine(group: {
  startCity?: string | null
  endCity?: string | null
  drivingMinutes: number
  trips: Pick<TripLeg, 'startTime' | 'endTime'>[]
}): { route: string; duration?: string } | undefined {
  if (group.trips.length === 0) {
    const route = groupRoute(group.startCity, group.endCity)
    return route ? { route } : undefined
  }
  // Compared as moments, not as text: the instants need not be written the same way.
  const earliest = (a: string, b: string) => (Date.parse(b) < Date.parse(a) ? b : a)
  const latest = (a: string, b: string) => (Date.parse(b) > Date.parse(a) ? b : a)
  const departure = instantToOslo(group.trips.map((leg) => leg.startTime).reduce(earliest)).time
  const arrival = instantToOslo(group.trips.map((leg) => leg.endTime).reduce(latest)).time
  const end = (city: string | null | undefined, time: string) => (city ? `${city} ${time}` : time)
  return {
    route: `${end(group.startCity, departure)} → ${end(group.endCity, arrival)}`,
    duration: formatDuration(group.drivingMinutes),
  }
}

/**
 * The stop between two trips: "Stopp i Flå · 3 min", or "Stopp · 3 min" when the city is unknown.
 *
 * @example
 * stopText({ city: 'Flå', minutes: 3 }) // 'Stopp i Flå · 3 min'
 * stopText({ minutes: 75 }) // 'Stopp · 1 t 15 min'
 */
export function stopText(stop: TripStop): string {
  const duration = formatDuration(stop.minutes)
  return stop.city ? `Stopp i ${stop.city} · ${duration}` : `Stopp · ${duration}`
}

export type DriveTone = 'faster' | 'slower'

// How many minutes a drive must be away from the average of the year to be marked. Minutes, not a
// share of the average: a driver feels the time saved or lost, and every drive goes to the same
// cabin, so they are about equally long. Below it the difference is traffic, and the API's average
// is in whole minutes.
const TONE_MINUTES = 10

/**
 * Whether a drive is clearly shorter (`faster`) or longer (`slower`) than the average of the year:
 * 10 minutes or more away from it. Otherwise, or without an average, `undefined`.
 *
 * @example
 * driveTone(200, 220) // 'faster'
 * driveTone(231, 220) // 'slower'
 * driveTone(215, 220) // undefined
 * driveTone(200, null) // undefined
 */
export function driveTone(
  minutes: number,
  average: number | null | undefined,
): DriveTone | undefined {
  if (average == null) return undefined
  // Rounded like the comparison text, so a drive is colored exactly when the text says 10 minutes or more.
  const difference = Math.round(minutes) - average
  if (Math.abs(difference) < TONE_MINUTES) return undefined
  return difference < 0 ? 'faster' : 'slower'
}

/**
 * How a drive compares with the average of the year, in words: "12 min raskere", "1 t 5 min
 * tregere", "Som snittet" (the same minute). `undefined` when there is no average.
 *
 * @example
 * averageComparison(208, 220) // '12 min raskere'
 * averageComparison(285, 220) // '1 t 5 min tregere'
 * averageComparison(220, 220) // 'Som snittet'
 */
export function averageComparison(
  minutes: number,
  average: number | null | undefined,
): string | undefined {
  if (average == null) return undefined
  const difference = Math.round(minutes) - average
  if (difference === 0) return 'Som snittet'
  return `${formatDuration(Math.abs(difference))} ${difference < 0 ? 'raskere' : 'tregere'}`
}

/**
 * How far a drive is from the average of the year, short enough for a header: "−11 min" (shorter)
 * or "+1 t 5 min" (longer), with a real minus sign. `undefined` without an average. The color of
 * the drive says which way is better; `averageComparison` has the same in words.
 *
 * @example
 * averageDifference(209, 220) // '−11 min'
 * averageDifference(285, 220) // '+1 t 5 min'
 * averageDifference(209, null) // undefined
 */
export function averageDifference(
  minutes: number,
  average: number | null | undefined,
): string | undefined {
  if (average == null) return undefined
  const difference = Math.round(minutes) - average
  return `${difference < 0 ? '−' : difference > 0 ? '+' : ''}${formatDuration(Math.abs(difference))}`
}

export type RowStatKind = 'toCabin' | 'fromCabin'

/** The averages of the year to and from the cabin, in whole minutes (`null`: no visit has one). */
export interface DriveAverages {
  toCabin?: number | null
  fromCabin?: number | null
}

/**
 * The driving time to the cabin and from it on a visit row, each with its `tone` against the
 * averages of the year (`driveTone`). A group the visit does not have is left out. The distance is
 * not here: the row shows it beside the trip count.
 *
 * @example
 * visitRowStats({ toCabin: { drivingMinutes: 200 }, fromCabin: null }, { toCabin: 230 })
 * // [{ kind: 'toCabin', text: '3 t 20 min', tone: 'faster' }]
 */
export function visitRowStats(
  visit: {
    toCabin?: { drivingMinutes: number } | null
    fromCabin?: { drivingMinutes: number } | null
  },
  averages: DriveAverages = {},
): { kind: RowStatKind; text: string; tone?: DriveTone }[] {
  const stats: { kind: RowStatKind; text: string; tone?: DriveTone }[] = []
  if (visit.toCabin) {
    const { drivingMinutes } = visit.toCabin
    stats.push({
      kind: 'toCabin',
      text: formatDuration(drivingMinutes),
      tone: driveTone(drivingMinutes, averages.toCabin),
    })
  }
  if (visit.fromCabin) {
    const { drivingMinutes } = visit.fromCabin
    stats.push({
      kind: 'fromCabin',
      text: formatDuration(drivingMinutes),
      tone: driveTone(drivingMinutes, averages.fromCabin),
    })
  }
  return stats
}
