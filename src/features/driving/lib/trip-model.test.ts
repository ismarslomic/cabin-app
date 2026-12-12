import { describe, expect, it } from 'vitest'
import {
  groupRoute,
  groupHeaderLine,
  legRoute,
  placeName,
  visitRowStats,
  tripCountText,
} from '@/features/driving/lib/trip-model.ts'

describe('trip model', () => {
  it('names an unknown place', () => {
    expect(placeName('Oslo')).toBe('Oslo')
    expect(placeName(null)).toBe('Ukjent sted')
    expect(placeName(undefined)).toBe('Ukjent sted')
  })

  it('writes a leg route with unknown places', () => {
    expect(legRoute('Oslo', 'Lillehammer')).toBe('Oslo → Lillehammer')
    expect(legRoute('Oslo', null)).toBe('Oslo → Ukjent sted')
    expect(legRoute(undefined, undefined)).toBe('Ukjent sted → Ukjent sted')
  })

  it('writes a group route without an arrow when a city is missing', () => {
    expect(groupRoute('Oslo', 'Lillehammer')).toBe('Oslo → Lillehammer')
    expect(groupRoute('Oslo', null)).toBe('Oslo')
    expect(groupRoute(undefined, 'Lillehammer')).toBe('Lillehammer')
    expect(groupRoute(null, undefined)).toBeUndefined()
  })

  it('counts trips in Norwegian', () => {
    expect(tripCountText(1)).toBe('1 tur')
    expect(tripCountText(6)).toBe('6 turer')
  })
})

describe('groupHeaderLine', () => {
  const leg = (startTime: string, endTime: string) => ({ startTime, endTime })

  it('writes the cities with their times, then the driving time', () => {
    expect(
      groupHeaderLine({
        startCity: 'Oslo',
        endCity: 'Ullsåk',
        drivingMinutes: 200,
        trips: [leg('2026-12-04T14:07:00Z', '2026-12-04T17:26:00Z')],
      }),
    ).toEqual({ route: 'Oslo 15:07 → Ullsåk 18:26', duration: '3 t 20 min' })
  })

  it('takes the earliest start and the latest end, whatever the order', () => {
    expect(
      groupHeaderLine({
        startCity: 'A',
        endCity: 'B',
        drivingMinutes: 150,
        trips: [
          leg('2026-12-10T12:00:00Z', '2026-12-10T13:30:00Z'),
          leg('2026-12-10T07:15:00Z', '2026-12-10T09:00:00Z'),
        ],
      }),
    ).toEqual({ route: 'A 08:15 → B 14:30', duration: '2 t 30 min' })
  })

  it('compares instants written in different ways', () => {
    expect(
      groupHeaderLine({
        startCity: 'A',
        endCity: 'B',
        drivingMinutes: 60,
        trips: [
          leg('2026-12-10T08:00:00.000Z', '2026-12-10T09:00:00Z'),
          leg('2026-12-10T07:30:00Z', '2026-12-10T09:00:00.000Z'),
          leg('2026-12-10T10:00:00+00:00', '2026-12-10T10:30:00+00:00'),
        ],
      }),
    ).toEqual({ route: 'A 08:30 → B 11:30', duration: '1 t' })
  })

  it('reads a trip across midnight and across the clock change in Oslo time', () => {
    // 2026-10-25 is the night clocks go back: 21:00Z is 23:00 CEST, 01:00Z is 02:00 CET.
    expect(
      groupHeaderLine({
        startCity: 'A',
        endCity: 'B',
        drivingMinutes: 240,
        trips: [leg('2026-10-24T21:00:00Z', '2026-10-25T01:00:00Z')],
      }),
    ).toEqual({ route: 'A 23:00 → B 02:00', duration: '4 t' })
  })

  it('leaves out the city that is missing, keeping its time', () => {
    expect(
      groupHeaderLine({
        startCity: null,
        endCity: 'B',
        drivingMinutes: 45,
        trips: [leg('2026-12-10T08:00:00Z', '2026-12-10T08:45:00Z')],
      }),
    ).toEqual({ route: '09:00 → B 09:45', duration: '45 min' })
  })

  it('is only the route for a group without legs, and nothing without cities', () => {
    expect(groupHeaderLine({ startCity: 'A', endCity: 'B', drivingMinutes: 0, trips: [] })).toEqual(
      { route: 'A → B' },
    )
    expect(groupHeaderLine({ drivingMinutes: 0, trips: [] })).toBeUndefined()
  })
})

describe('visitRowStats', () => {
  const totals = { distanceKm: 427.8 }

  it('gives the distance and the drives to and from the cabin', () => {
    expect(
      visitRowStats({
        totals,
        toCabin: { drivingMinutes: 200 },
        fromCabin: { drivingMinutes: 253 },
      }),
    ).toEqual([
      { kind: 'distance', text: '427,8 km' },
      { kind: 'toCabin', text: '3 t 20 min' },
      { kind: 'fromCabin', text: '4 t 13 min' },
    ])
  })

  it('leaves out a missing group', () => {
    expect(visitRowStats({ totals, fromCabin: { drivingMinutes: 45 } })).toEqual([
      { kind: 'distance', text: '427,8 km' },
      { kind: 'fromCabin', text: '45 min' },
    ])
    expect(visitRowStats({ totals, toCabin: null, fromCabin: null })).toHaveLength(1)
  })
})
