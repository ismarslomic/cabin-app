import { describe, expect, it } from 'vitest'
import { formatKm, formatKmDecimal, formatSpeedKmh } from '@/shared/lib/distance.ts'

describe('formatKm', () => {
  it('rounds and groups thousands with a no-break space', () => {
    expect(formatKm(1240.4)).toBe('1\u00a0240')
  })

  it('shows 0 when there is no distance', () => {
    expect(formatKm(null)).toBe('0')
    expect(formatKm(undefined)).toBe('0')
  })
})

describe('formatKmDecimal', () => {
  it('writes one decimal with a comma', () => {
    expect(formatKmDecimal(427.83)).toBe('427,8')
    expect(formatKmDecimal(12)).toBe('12,0')
  })

  it('groups thousands with a no-break space', () => {
    expect(formatKmDecimal(1240.46)).toBe('1\u00a0240,5')
  })

  it('shows 0,0 when there is no distance', () => {
    expect(formatKmDecimal(null)).toBe('0,0')
    expect(formatKmDecimal(undefined)).toBe('0,0')
    expect(formatKmDecimal(-0.04)).toBe('0,0')
  })
})

describe('formatSpeedKmh', () => {
  it('adds the unit', () => {
    expect(formatSpeedKmh(54.46)).toBe('54,5 km/t')
    expect(formatSpeedKmh(null)).toBe('0,0 km/t')
  })
})
