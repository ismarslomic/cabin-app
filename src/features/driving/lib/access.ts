import type { components } from '@/shared/api/schema.ts'

type AppRole = components['schemas']['MeResponse']['role']

/**
 * Whether a role may see the Kjøring tab (the API answers 403 for a guest user).
 *
 * @example
 * canSeeDriving('FAMILY_USER') // true
 * canSeeDriving('GUEST_USER') // false
 */
export function canSeeDriving(role: AppRole): boolean {
  return role === 'ADMIN' || role === 'FAMILY_USER'
}
