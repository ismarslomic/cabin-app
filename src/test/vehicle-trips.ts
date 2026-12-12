import type { TripLeg, TripVisit, VehicleTrips } from '@/features/driving/api/vehicle-trips-api.ts'

/**
 * A leg of a trip, 08:00–10:00 Oslo time on 2026-07-10 (summer time), Oslo to Lillehammer.
 *
 * @example
 * leg({ id: 'l2', startCity: null })
 */
export function leg(overrides: Partial<TripLeg> = {}): TripLeg {
  return {
    id: 'l1',
    startTime: '2026-07-10T06:00:00Z',
    endTime: '2026-07-10T08:00:00Z',
    startCity: 'Oslo',
    endCity: 'Lillehammer',
    distanceKm: 120.34,
    drivingMinutes: 120,
    averageSpeedKmh: 60.17,
    dataQuality: 'COMPLETE',
    ...overrides,
  }
}

/**
 * A visit with a trip to and from the cabin, none at the cabin. Pass `toCabin: null` to leave a
 * group out.
 *
 * @example
 * visit({ id: 'v2', atCabin: { tripCount: 1, distanceKm: 3, drivingMinutes: 5, trips: [leg()] } })
 */
export function visit(overrides: Partial<TripVisit> = {}): TripVisit {
  return {
    id: 'v1',
    startTime: '2026-07-10T13:00:00Z',
    endTime: '2026-07-12T10:00:00Z',
    startDate: '2026-07-10',
    endDate: '2026-07-12',
    reservationOrderInYear: 12,
    status: 'COMPLETED',
    totals: { tripCount: 2, distanceKm: 240.68, drivingMinutes: 240, averageSpeedKmh: 60.17 },
    toCabin: {
      tripCount: 1,
      distanceKm: 120.34,
      drivingMinutes: 120,
      averageSpeedKmh: 60.17,
      startCity: 'Oslo',
      endCity: 'Lillehammer',
      stops: [{ city: 'Hamar', minutes: 20 }],
      trips: [leg()],
    },
    atCabin: null,
    fromCabin: {
      tripCount: 1,
      distanceKm: 120.34,
      drivingMinutes: 120,
      averageSpeedKmh: 60.17,
      startCity: 'Lillehammer',
      endCity: 'Oslo',
      stops: [],
      trips: [
        leg({
          id: 'l3',
          startTime: '2026-07-12T10:00:00Z',
          endTime: '2026-07-12T12:00:00Z',
          startCity: 'Lillehammer',
          endCity: 'Oslo',
        }),
      ],
    },
    ...overrides,
  } as TripVisit
}

/**
 * A `GET /api/reservations/vehicle-trips` answer. The summary is added up from the visits unless
 * given.
 *
 * @example
 * Response.json(vehicleTrips(2026, [visit()]))
 */
export function vehicleTrips(
  year: number,
  visits: TripVisit[] = [],
  summary?: VehicleTrips['summary'],
): VehicleTrips {
  return {
    year,
    summary: summary ?? {
      visitCount: visits.length,
      tripCount: visits.reduce((sum, item) => sum + item.totals.tripCount, 0),
      distanceKm: visits.reduce((sum, item) => sum + item.totals.distanceKm, 0),
      drivingMinutes: visits.reduce((sum, item) => sum + item.totals.drivingMinutes, 0),
      avgToCabinMinutes: average(visits.flatMap((item) => item.toCabin?.drivingMinutes ?? [])),
      avgFromCabinMinutes: average(visits.flatMap((item) => item.fromCabin?.drivingMinutes ?? [])),
    },
    visits,
  }
}

// The mean in whole minutes (decimals dropped), null for no values: how the API gives the averages.
function average(values: number[]): number | null {
  return values.length === 0
    ? null
    : Math.floor(values.reduce((sum, value) => sum + value, 0) / values.length)
}

/**
 * For a fetch stub of a test that mounts the whole app: the answer to a vehicle trips request (a
 * year without trips), or undefined for any other URL. The Kjøring tab is mounted for a family
 * user and asks for its trips whatever the test is about.
 *
 * @example
 * const trips = vehicleTripsResponse(url)
 * if (trips) return Promise.resolve(trips)
 */
export function vehicleTripsResponse(url: string): Response | undefined {
  const prefix = '/api/reservations/vehicle-trips?year='
  return url.startsWith(prefix)
    ? Response.json(vehicleTrips(Number(url.slice(prefix.length))))
    : undefined
}
