import { describe, expect, it } from 'vitest'
import type { Guest, Reservation } from '@/features/reservations/api/types.ts'
import {
  auditTexts,
  checkSourceText,
  deleteChangesStatistics,
  hasCheckInOut,
} from '@/features/reservations/lib/reservation-info.ts'

const reservation = (overrides: Partial<Reservation> = {}): Reservation =>
  ({
    status: 'UPCOMING',
    createdBy: 'kari',
    createdTime: '2026-06-01T09:15:00Z',
    ...overrides,
  }) as Reservation

const guests = [{ id: 'kari', firstName: 'Kari', lastName: 'Nordmann' }] as Guest[]

describe('hasCheckInOut', () => {
  it('is true with a check-in or a check-out', () => {
    expect(hasCheckInOut(reservation())).toBe(false)
    expect(hasCheckInOut(reservation({ checkIn: { time: 'x' } as Reservation['checkIn'] }))).toBe(
      true,
    )
    expect(hasCheckInOut(reservation({ checkOut: { time: 'x' } as Reservation['checkOut'] }))).toBe(
      true,
    )
  })
})

describe('deleteChangesStatistics', () => {
  it('is true for a reservation that is over or has a check-in', () => {
    expect(deleteChangesStatistics(reservation())).toBe(false)
    expect(deleteChangesStatistics(reservation({ status: 'ONGOING' }))).toBe(false)
    expect(deleteChangesStatistics(reservation({ status: 'COMPLETED' }))).toBe(true)
    expect(
      deleteChangesStatistics(reservation({ checkIn: { time: 'x' } as Reservation['checkIn'] })),
    ).toBe(true)
  })
})

describe('auditTexts', () => {
  it('names the guest and writes the Oslo date and time', () => {
    expect(auditTexts(reservation(), guests, '2026-11-23')).toEqual([
      'Opprettet av Kari Nordmann man 1. juni 11:15',
    ])
  })

  it('uses the Oslo date, not the UTC date, late in the evening', () => {
    const late = reservation({ createdTime: '2026-05-31T22:30:00Z' })
    expect(auditTexts(late, guests, '2026-11-23')).toEqual([
      'Opprettet av Kari Nordmann man 1. juni 00:30',
    ])
  })

  it('shows the raw value when it is not a guest', () => {
    expect(auditTexts(reservation({ createdBy: 'system' }), guests, '2026-11-23')[0]).toBe(
      'Opprettet av system man 1. juni 11:15',
    )
  })

  it('writes yesterday and today as words', () => {
    expect(auditTexts(reservation(), guests, '2026-06-02')[0]).toBe(
      'Opprettet av Kari Nordmann i går 11:15',
    )
    expect(auditTexts(reservation(), guests, '2026-06-01')[0]).toBe(
      'Opprettet av Kari Nordmann i dag 11:15',
    )
  })

  it('writes the day word on the change line too', () => {
    const changed = reservation({ updatedTime: '2026-06-02T06:00:00Z', updatedBy: 'kari' })
    expect(auditTexts(changed, guests, '2026-06-02')[1]).toBe('Endret av Kari Nordmann i dag 08:00')
  })

  it('writes the year when it is not the current one', () => {
    expect(auditTexts(reservation(), guests, '2027-01-05')[0]).toContain('2026')
  })

  it('adds who changed it and when', () => {
    const changed = reservation({ updatedTime: '2026-06-02T06:00:00Z', updatedBy: 'kari' })
    expect(auditTexts(changed, guests, '2026-11-23')).toEqual([
      'Opprettet av Kari Nordmann man 1. juni 11:15',
      'Endret av Kari Nordmann tir 2. juni 08:00',
    ])
  })

  it('has no change line when it was never edited', () => {
    const never = reservation({ updatedTime: null, updatedBy: null })
    expect(auditTexts(never, guests, '2026-11-23')).toHaveLength(1)
    expect(auditTexts(reservation(), guests, '2026-11-23')).toHaveLength(1)
  })
})

describe('checkSourceText', () => {
  it.each([
    ['CHECK_IN_SENSOR', 'Via sensor'],
    ['VEHICLE_TRIP', 'Via bilturer'],
    ['CALENDAR_EVENT', 'Fra kalenderen'],
  ])('writes %s as "%s"', (source, text) => {
    expect(checkSourceText(source)).toBe(text)
  })

  it('gives nothing for a source it does not know', () => {
    expect(checkSourceText('NEW_SOURCE')).toBeUndefined()
  })
})
