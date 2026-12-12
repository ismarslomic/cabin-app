import { describe, expect, it } from 'vitest'
import { canSeeDriving } from '@/features/driving/lib/access.ts'

describe('canSeeDriving', () => {
  it('allows admin and family user', () => {
    expect(canSeeDriving('ADMIN')).toBe(true)
    expect(canSeeDriving('FAMILY_USER')).toBe(true)
  })

  it('does not allow a guest user', () => {
    expect(canSeeDriving('GUEST_USER')).toBe(false)
  })
})
