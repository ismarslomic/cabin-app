import type { TripLeg } from '@/features/driving/api/vehicle-trips-api.ts'
import { formatKmDecimalUnit } from '@/shared/lib/distance.ts'
import { formatDuration } from '@/shared/lib/duration.ts'
import { instantToOslo } from '@/shared/lib/times.ts'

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
 * They are apart so the page can keep the duration together when the line wraps. The times are the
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

export type RowStatKind = 'distance' | 'toCabin' | 'fromCabin'

/**
 * The figures on a visit row: the distance, then the driving time to the cabin and from it. A
 * group the visit does not have is left out.
 *
 * @example
 * visitRowStats({ totals: { distanceKm: 427.8 }, toCabin: { drivingMinutes: 200 }, fromCabin: null })
 * // [{ kind: 'distance', text: '427,8 km' }, { kind: 'toCabin', text: '3 t 20 min' }]
 */
export function visitRowStats(visit: {
  totals: { distanceKm: number }
  toCabin?: { drivingMinutes: number } | null
  fromCabin?: { drivingMinutes: number } | null
}): { kind: RowStatKind; text: string }[] {
  const stats: { kind: RowStatKind; text: string }[] = [
    { kind: 'distance', text: formatKmDecimalUnit(visit.totals.distanceKm) },
  ]
  if (visit.toCabin)
    stats.push({ kind: 'toCabin', text: formatDuration(visit.toCabin.drivingMinutes) })
  if (visit.fromCabin) {
    stats.push({ kind: 'fromCabin', text: formatDuration(visit.fromCabin.drivingMinutes) })
  }
  return stats
}
