import { describe, expect, it } from 'vitest'
import { genderLabels, roleLabels } from '@/shared/lib/person-labels.ts'

describe('person labels', () => {
  it('names every role', () => {
    expect(roleLabels).toEqual({
      ADMIN: 'Administrator',
      FAMILY_USER: 'Familie',
      GUEST_USER: 'Gjest',
    })
  })

  it('names every gender', () => {
    expect(genderLabels).toEqual({ MALE: 'Mann', FEMALE: 'Kvinne' })
  })
})
