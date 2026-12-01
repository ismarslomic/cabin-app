import { describe, expect, it } from 'vitest'
import type { Reservation } from '@/features/reservations/api/types.ts'
import {
  buildCreateRequest,
  buildUpdateRequest,
  draftFromReservation,
  defaultGuests,
  initialPeriod,
  isSameGuests,
  normalizeGuestDates,
  isSamePeriod,
  reconcileGuestDates,
  type DraftGuest,
} from '@/features/reservations/lib/draft.ts'

const guest = (guestId: string, fromDate: string | null = null, toDate: string | null = null) =>
  ({ guestId, fromDate, toDate }) satisfies DraftGuest

describe('reconcileGuestDates', () => {
  it('keeps dates that still fit', () => {
    const guests = [guest('a', '2026-12-05', '2026-12-06')]
    const result = reconcileGuestDates(guests, '2026-12-04', '2026-12-07')
    expect(result).toEqual({ guests, resetGuestIds: [] })
  })

  it('resets only the dates that no longer fit', () => {
    const result = reconcileGuestDates(
      [guest('a', '2026-12-05', '2026-12-06'), guest('b', '2026-12-04', null), guest('c')],
      '2026-12-05',
      '2026-12-07',
    )
    expect(result.guests).toEqual([
      // Its own arrival is now the first day of the period: the same as none.
      guest('a', null, '2026-12-06'),
      guest('b', null, null),
      guest('c'),
    ])
    expect(result.resetGuestIds).toEqual(['b'])
  })

  it('stores an own date that now equals the period as none, without counting it as a reset', () => {
    const result = reconcileGuestDates(
      [guest('a', '2026-12-05', '2026-12-07')],
      '2026-12-05',
      '2026-12-07',
    )
    expect(result).toEqual({ guests: [guest('a')], resetGuestIds: [] })
  })

  it('resets a departure before the kept arrival', () => {
    const result = reconcileGuestDates(
      [guest('a', '2026-12-06', '2026-12-05')],
      '2026-12-04',
      '2026-12-08',
    )
    expect(result.guests[0]).toEqual(guest('a', '2026-12-06', null))
    expect(result.resetGuestIds).toEqual(['a'])
  })
})

describe('buildCreateRequest', () => {
  const period = {
    startDate: '2026-12-04',
    endDate: '2026-12-06',
    arrivalTime: '16:00',
    departureTime: '13:00',
  }

  it('sends UTC instants for the Oslo times', () => {
    const request = buildCreateRequest(period, [guest('a')])
    expect(request.startTime).toBe('2026-12-04T15:00:00Z')
    expect(request.endTime).toBe('2026-12-06T12:00:00Z')
  })

  it('treats a guest date on the first or last day as the group date', () => {
    const request = buildCreateRequest(period, [
      guest('a', '2026-12-04', '2026-12-06'),
      guest('b', '2026-12-05', '2026-12-05'),
    ])
    expect(request.guests).toEqual([
      { guestId: 'a', fromDate: null, toDate: null },
      { guestId: 'b', fromDate: '2026-12-05', toDate: '2026-12-05' },
    ])
  })
})

describe('defaultGuests', () => {
  it('takes the family and the current user, once each', () => {
    const all = [
      { id: 'ola', isFamily: true },
      { id: 'per', isFamily: false },
      { id: 'kari', isFamily: false },
    ]
    expect(defaultGuests(all, 'kari').map((g) => g.guestId)).toEqual(['ola', 'kari'])
    expect(defaultGuests(all, 'ola').map((g) => g.guestId)).toEqual(['ola'])
  })
})

describe('initialPeriod', () => {
  it('is the coming weekend with the default times', () => {
    expect(initialPeriod('2026-11-23')).toEqual({
      startDate: '2026-11-27',
      endDate: '2026-11-29',
      arrivalTime: '16:00',
      departureTime: '13:00',
    })
  })

  it('compares periods field by field', () => {
    const period = initialPeriod('2026-11-23')
    expect(isSamePeriod(period, { ...period })).toBe(true)
    expect(isSamePeriod(period, { ...period, endDate: '2026-11-30' })).toBe(false)
    expect(isSamePeriod(period, { ...period, arrivalTime: '17:00' })).toBe(false)
  })
})

describe('isSameGuests', () => {
  it('is true for the same guests with the same dates', () => {
    expect(
      isSameGuests([guest('a'), guest('b', '2026-12-05')], [guest('a'), guest('b', '2026-12-05')]),
    ).toBe(true)
  })

  it('is false when a guest, an order or a date differs', () => {
    expect(isSameGuests([guest('a')], [guest('a'), guest('b')])).toBe(false)
    expect(isSameGuests([guest('a'), guest('b')], [guest('b'), guest('a')])).toBe(false)
    expect(isSameGuests([guest('a')], [guest('a', '2026-12-05')])).toBe(false)
    expect(isSameGuests([guest('a')], [guest('a', null, '2026-12-05')])).toBe(false)
  })
})

describe('normalizeGuestDates', () => {
  const period = {
    startDate: '2026-11-27',
    endDate: '2026-11-29',
    arrivalTime: '16:00',
    departureTime: '13:00',
  }

  it("sets an own date equal to the reservation's back to null", () => {
    expect(normalizeGuestDates(guest('a', '2026-11-27', '2026-11-29'), period)).toEqual(guest('a'))
  })

  it('keeps own dates that differ, each on its own', () => {
    expect(normalizeGuestDates(guest('a', '2026-11-28', '2026-11-29'), period)).toEqual(
      guest('a', '2026-11-28', null),
    )
    expect(normalizeGuestDates(guest('a', '2026-11-27', '2026-11-28'), period)).toEqual(
      guest('a', null, '2026-11-28'),
    )
  })

  it('does not mix the days up: an own departure on the first day stays', () => {
    expect(normalizeGuestDates(guest('a', null, '2026-11-27'), period)).toEqual(
      guest('a', null, '2026-11-27'),
    )
  })
})

// A guest as the API returns it: the stay dates are always set (the reservation's own days by default).
const stay = (
  overrides: Partial<Reservation['guests'][number]> & { guestId: string },
): Reservation['guests'][number] => ({
  firstName: 'X',
  lastName: 'X',
  stayStartDate: '2026-12-04',
  stayEndDate: '2026-12-06',
  ...overrides,
})

const stored = (overrides: Partial<Reservation> = {}): Reservation =>
  ({
    id: '_r1',
    version: 7,
    startTime: '2026-12-04T15:00:00Z',
    endTime: '2026-12-06T12:00:00Z',
    startDate: '2026-12-04',
    endDate: '2026-12-06',
    guests: [
      stay({ guestId: 'z', firstName: 'Åse' }),
      stay({ guestId: 'b', firstName: 'Bo', stayStartDate: '2026-12-05' }),
      stay({ guestId: 'a', firstName: 'Anna', stayEndDate: '2026-12-05' }),
    ],
    ...overrides,
  }) as Reservation

describe('draftFromReservation', () => {
  it('reads the period as Oslo dates and times', () => {
    expect(draftFromReservation(stored()).period).toEqual({
      startDate: '2026-12-04',
      endDate: '2026-12-06',
      arrivalTime: '16:00',
      departureTime: '13:00',
    })
  })

  it('shows a legacy time before 02:00 on the Oslo date, which is the next day after UTC', () => {
    const { period } = draftFromReservation(
      stored({ startTime: '2026-12-03T23:30:00Z', endTime: '2026-12-06T00:30:00Z' }),
    )
    expect(period).toEqual({
      startDate: '2026-12-04',
      endDate: '2026-12-06',
      arrivalTime: '00:30',
      departureTime: '01:30',
    })
  })

  it('copies the guests, with null for a missing date, sorted by first name', () => {
    expect(draftFromReservation(stored()).guests).toEqual([
      guest('a', null, '2026-12-05'),
      guest('b', '2026-12-05', null),
      guest('z'),
    ])
  })

  it('turns a stay equal to the reservation days into null, as the API stores it', () => {
    const { guests } = draftFromReservation(
      stored({
        guests: [
          stay({ guestId: 'with-group' }),
          stay({ guestId: 'late', stayStartDate: '2026-12-05' }),
          stay({ guestId: 'early', stayEndDate: '2026-12-05' }),
        ],
      }),
    )
    expect(guests.map(({ guestId, fromDate, toDate }) => ({ guestId, fromDate, toDate }))).toEqual([
      { guestId: 'early', fromDate: null, toDate: '2026-12-05' },
      { guestId: 'late', fromDate: '2026-12-05', toDate: null },
      { guestId: 'with-group', fromDate: null, toDate: null },
    ])
  })

  it('sorts guests with the same first name by guest id', () => {
    const { guests } = draftFromReservation(
      stored({
        guests: [stay({ guestId: 'y', firstName: 'Bo' }), stay({ guestId: 'x', firstName: 'Bo' })],
      }),
    )
    expect(guests.map((g) => g.guestId)).toEqual(['x', 'y'])
  })
})

describe('buildUpdateRequest', () => {
  it('sends the loaded instants, dates and version while the period is unchanged', () => {
    // A legacy instant: seconds, and a time before 02:00 that does not round-trip.
    const reservation = stored({
      startTime: '2026-12-03T23:30:15Z',
      endTime: '2026-12-06T12:00:30Z',
    })
    const { period, guests } = draftFromReservation(reservation)
    const withEdit = [...guests, guest('n', '2026-12-05', null)]
    expect(buildUpdateRequest(reservation, period, withEdit)).toEqual({
      version: 7,
      startTime: '2026-12-03T23:30:15Z',
      endTime: '2026-12-06T12:00:30Z',
      guests: [
        { guestId: 'a', fromDate: null, toDate: '2026-12-05' },
        { guestId: 'b', fromDate: '2026-12-05', toDate: null },
        { guestId: 'z', fromDate: null, toDate: null },
        { guestId: 'n', fromDate: '2026-12-05', toDate: null },
      ],
    })
  })

  it('does not normalise guest dates while the period is unchanged', () => {
    // UTC dates of the loaded guests are compared with Oslo dates only for a changed period.
    const reservation = stored({
      startTime: '2026-12-03T23:30:00Z',
      startDate: '2026-12-03',
      guests: [stay({ guestId: 'a', stayStartDate: '2026-12-04' })],
    })
    const { period, guests } = draftFromReservation(reservation)
    expect(buildUpdateRequest(reservation, period, guests).guests).toEqual([
      { guestId: 'a', fromDate: '2026-12-04', toDate: null },
    ])
  })

  it('rebuilds the instants and normalises guest dates when the period changed', () => {
    const reservation = stored()
    const { guests } = draftFromReservation(reservation)
    const period = {
      startDate: '2026-12-05',
      endDate: '2026-12-07',
      arrivalTime: '15:00',
      departureTime: '12:00',
    }
    expect(
      buildUpdateRequest(reservation, period, [guest('n', '2026-12-05', '2026-12-06'), ...guests]),
    ).toEqual({
      version: 7,
      startTime: '2026-12-05T14:00:00Z',
      endTime: '2026-12-07T11:00:00Z',
      guests: [
        { guestId: 'n', fromDate: null, toDate: '2026-12-06' },
        { guestId: 'a', fromDate: null, toDate: '2026-12-05' },
        // Its own arrival equals the new first day: the same as the group's.
        { guestId: 'b', fromDate: null, toDate: null },
        { guestId: 'z', fromDate: null, toDate: null },
      ],
    })
  })

  it('rebuilds the instants when only a time changed', () => {
    const reservation = stored()
    const { period, guests } = draftFromReservation(reservation)
    const request = buildUpdateRequest(reservation, { ...period, arrivalTime: '17:00' }, guests)
    expect(request.startTime).toBe('2026-12-04T16:00:00Z')
    expect(request.endTime).toBe('2026-12-06T12:00:00Z')
  })
})
