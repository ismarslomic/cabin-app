import { describe, expect, it } from 'vitest'
import {
  averageComparison,
  averageDifference,
  driveTone,
  groupRoute,
  groupHeaderLine,
  legRoute,
  placeName,
  stopText,
  visitRowStats,
  visitState,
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

describe('stopText', () => {
  it('names the city of the stop and how long it lasted', () => {
    expect(stopText({ city: 'Flå', minutes: 3 })).toBe('Stopp i Flå · 3 min')
  })

  it('leaves out an unknown city', () => {
    expect(stopText({ minutes: 75 })).toBe('Stopp · 1 t 15 min')
    expect(stopText({ city: null, minutes: 20 })).toBe('Stopp · 20 min')
  })
})

describe('driveTone', () => {
  it('marks a drive 10 minutes or more shorter or longer than the average', () => {
    expect(driveTone(200, 220)).toBe('faster')
    expect(driveTone(210, 220)).toBe('faster')
    expect(driveTone(230, 220)).toBe('slower')
    expect(driveTone(250, 220)).toBe('slower')
  })

  it('leaves a drive less than 10 minutes from the average unmarked', () => {
    expect(driveTone(211, 220)).toBeUndefined()
    expect(driveTone(220, 220)).toBeUndefined()
    expect(driveTone(229, 220)).toBeUndefined()
  })

  it('is the same for a short and a long average', () => {
    expect(driveTone(30, 40)).toBe('faster')
    expect(driveTone(31, 40)).toBeUndefined()
    expect(driveTone(308, 318)).toBe('faster')
    expect(driveTone(309, 318)).toBeUndefined()
  })

  it('has no tone without an average', () => {
    expect(driveTone(200, null)).toBeUndefined()
    expect(driveTone(200, undefined)).toBeUndefined()
  })
})

describe('averageComparison', () => {
  it('says how far a drive is from the average', () => {
    expect(averageComparison(208, 220)).toBe('12 min raskere')
    expect(averageComparison(285, 220)).toBe('1 t 5 min tregere')
    expect(averageComparison(220, 220)).toBe('Som snittet')
  })

  it('says nothing without an average', () => {
    expect(averageComparison(208, null)).toBeUndefined()
  })
})

describe('averageDifference', () => {
  it('gives the distance from the average with a sign', () => {
    expect(averageDifference(209, 220)).toBe('−11 min')
    expect(averageDifference(285, 220)).toBe('+1 t 5 min')
    expect(averageDifference(220, 220)).toBe('0 min')
  })

  it('says nothing without an average', () => {
    expect(averageDifference(209, null)).toBeUndefined()
  })
})

describe('visitRowStats', () => {
  it('gives the drives to and from the cabin', () => {
    expect(
      visitRowStats({ toCabin: { drivingMinutes: 200 }, fromCabin: { drivingMinutes: 253 } }),
    ).toEqual([
      { kind: 'toCabin', text: '3 t 20 min', tone: undefined },
      { kind: 'fromCabin', text: '4 t 13 min', tone: undefined },
    ])
  })

  it('gives each drive its tone against the averages', () => {
    expect(
      visitRowStats(
        { toCabin: { drivingMinutes: 200 }, fromCabin: { drivingMinutes: 253 } },
        { toCabin: 230, fromCabin: 220 },
      ),
    ).toEqual([
      { kind: 'toCabin', text: '3 t 20 min', tone: 'faster' },
      { kind: 'fromCabin', text: '4 t 13 min', tone: 'slower' },
    ])
  })

  it('leaves out a missing group', () => {
    expect(visitRowStats({ fromCabin: { drivingMinutes: 45 } })).toEqual([
      { kind: 'fromCabin', text: '45 min', tone: undefined },
    ])
    expect(visitRowStats({ toCabin: null, fromCabin: null })).toEqual([])
  })
})

describe('visitState', () => {
  it('gives the title and state color of a visit', () => {
    expect(visitState('COMPLETED')).toEqual({
      label: 'Tidligere besøk',
      className: 'state-card-past',
    })
    expect(visitState('ONGOING').className).toBe('state-card-current')
    expect(visitState('UPCOMING')).toEqual({ label: 'Neste besøk', className: 'state-card-next' })
  })
})
