import type { components } from '@/shared/api/schema.ts'

type Gender = components['schemas']['MeResponse']['gender']
type AppRole = components['schemas']['MeResponse']['role']

/**
 * The Norwegian name of each role in the application.
 *
 * @example
 * roleLabels.FAMILY_USER // 'Familie'
 */
export const roleLabels: Record<AppRole, string> = {
  ADMIN: 'Administrator',
  FAMILY_USER: 'Familie',
  GUEST_USER: 'Gjest',
}

/**
 * The Norwegian name of each gender.
 *
 * @example
 * genderLabels.FEMALE // 'Kvinne'
 */
export const genderLabels: Record<Gender, string> = {
  MALE: 'Mann',
  FEMALE: 'Kvinne',
}
