import { describe, expect, it } from 'vitest'
import { isEmail } from '@/shared/lib/email.ts'

describe('isEmail', () => {
  it.each(['ola@example.com', '  ola.nordmann@mail.example.no  ', 'a+b@c.dk'])(
    'accepts %s',
    (value) => {
      expect(isEmail(value)).toBe(true)
    },
  )

  it.each([
    '',
    'ola',
    'ola@',
    '@example.com',
    'ola@example',
    'ola@example.',
    'o la@example.com',
    'a@@b.no',
    'a@b@c.no',
  ])('rejects "%s"', (value) => {
    expect(isEmail(value)).toBe(false)
  })
})
