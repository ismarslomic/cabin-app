import { describe, expect, it } from 'vitest'
import type { Guest, Reservation } from '@/features/reservations/api/types.ts'
import {
  createdByText,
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

describe('createdByText', () => {
  it('names the guest and writes the Oslo date', () => {
    expect(createdByText(reservation(), guests, '2026-11-23')).toBe(
      'Opprettet av Kari Nordmann man 1. juni',
    )
  })

  it('uses the Oslo date, not the UTC date, late in the evening', () => {
    const late = reservation({ createdTime: '2026-05-31T22:30:00Z' })
    expect(createdByText(late, guests, '2026-11-23')).toBe('Opprettet av Kari Nordmann man 1. juni')
  })

  it('shows the raw value when it is not a guest', () => {
    expect(createdByText(reservation({ createdBy: 'system' }), guests, '2026-11-23')).toBe(
      'Opprettet av system man 1. juni',
    )
  })

  it('writes the year when it is not the current one', () => {
    expect(createdByText(reservation(), guests, '2027-01-05')).toContain('2026')
  })
})
