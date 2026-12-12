import type { components } from '@/shared/api/schema.ts'
import { ensureOk } from '@/shared/lib/api-error.ts'
import { appFetch } from '@/shared/lib/http.ts'

export type VehicleTrips = components['schemas']['ReservationVehicleTripsResponse']
export type TripVisit = components['schemas']['ReservationVehicleTripVisit']
export type TripLeg = components['schemas']['VehicleTripLeg']
export type TripStop = components['schemas']['TripStop']

/**
 * The visits of a year that have vehicle trips, latest first, with the totals of the year. The
 * year is the UTC year of a visit's start date (the API's definition). Not for a guest user (403).
 */
export async function fetchVehicleTrips(year: number): Promise<VehicleTrips> {
  const response = await appFetch(`/api/reservations/vehicle-trips?year=${year}`, {
    headers: { Accept: 'application/json' },
  })
  await ensureOk(response)
  return (await response.json()) as VehicleTrips
}
