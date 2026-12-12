import { useSyncExternalStore } from 'react'
import type { VehicleTrips } from '@/features/driving/api/vehicle-trips-api.ts'

// One shared copy of the answer per year: the Kjøring list and the visit page read the same data,
// so the visit page needs no endpoint of its own (the API has none).
let cache = new Map<number, VehicleTrips>()
const listeners = new Set<() => void>()

function emit() {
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

export function storeYearTrips(year: number, trips: VehicleTrips) {
  cache = new Map(cache).set(year, trips)
  emit()
}

/** Forgets every year but `year`: another year starts from the loading state, never from old data. */
export function dropYearsExcept(year: number) {
  if (![...cache.keys()].some((key) => key !== year)) return
  const kept = cache.get(year)
  cache = new Map(kept ? [[year, kept]] : [])
  emit()
}

/** The cached answer for a year, or undefined while it is not loaded. */
export function useYearTrips(year: number): VehicleTrips | undefined {
  return useSyncExternalStore(subscribe, () => cache.get(year))
}

/** For tests: forget everything. */
export function resetVehicleTripsStore() {
  cache = new Map()
  emit()
}
