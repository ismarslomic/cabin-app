import type { components } from '@/shared/api/schema.ts'

type AppRole = components['schemas']['MeResponse']['role']

/**
 * Whether a role may create reservations (the API answers 403 for a guest user).
 *
 * @example
 * canCreateReservation('FAMILY_USER') // true
 */
export function canCreateReservation(role: AppRole): boolean {
  return role === 'ADMIN' || role === 'FAMILY_USER'
}

/**
 * Whether a role may edit and delete any reservation (the API answers 403 for a guest user).
 *
 * @example
 * canEditReservation('GUEST_USER') // false
 */
export function canEditReservation(role: AppRole): boolean {
  return role === 'ADMIN' || role === 'FAMILY_USER'
}

/**
 * Whether a role may register a new guest (the API answers 403 for everyone but an admin).
 *
 * @example
 * canCreateGuest('FAMILY_USER') // false
 */
export function canCreateGuest(role: AppRole): boolean {
  return role === 'ADMIN'
}
