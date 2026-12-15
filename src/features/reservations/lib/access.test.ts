import { describe, expect, it } from 'vitest'
import {
  canCreateGuest,
  canCreateReservation,
  canEditReservation,
} from '@/features/reservations/lib/access.ts'

describe('canCreateReservation', () => {
  it('lets an admin and a family user create reservations', () => {
    expect(canCreateReservation('ADMIN')).toBe(true)
    expect(canCreateReservation('FAMILY_USER')).toBe(true)
  })

  it('does not let a guest user', () => {
    expect(canCreateReservation('GUEST_USER')).toBe(false)
  })
})

describe('canEditReservation', () => {
  it('lets an admin and a family user edit reservations', () => {
    expect(canEditReservation('ADMIN')).toBe(true)
    expect(canEditReservation('FAMILY_USER')).toBe(true)
  })

  it('does not let a guest user', () => {
    expect(canEditReservation('GUEST_USER')).toBe(false)
  })
})

describe('canCreateGuest', () => {
  it('lets only an admin register a guest', () => {
    expect(canCreateGuest('ADMIN')).toBe(true)
    expect(canCreateGuest('FAMILY_USER')).toBe(false)
    expect(canCreateGuest('GUEST_USER')).toBe(false)
  })
})
