import { describe, expect, it } from 'vitest'
import { formatKm, formatKmDecimalUnit, formatSpeedKmh } from '@/shared/lib/distance.ts'

describe('formatKm', () => {
  it('rounds and groups thousands with a no-break space', () => {
    expect(formatKm(1240.4)).toBe('1\u00a0240')
  })

  it('shows 0 when there is no distance', () => {
    expect(formatKm(null)).toBe('0')
    expect(formatKm(undefined)).toBe('0')
  })
})

describe('formatKmDecimalUnit', () => {
  it('writes one decimal and the unit', () => {
    expect(formatKmDecimalUnit(427.83)).toBe('427,8 km')
    expect(formatKmDecimalUnit(1240.46)).toBe('1\u00a0240,5 km')
  })

  it('shows 0,0 km when there is no distance', () => {
    expect(formatKmDecimalUnit(null)).toBe('0,0 km')
    expect(formatKmDecimalUnit(undefined)).toBe('0,0 km')
    expect(formatKmDecimalUnit(-3)).toBe('0,0 km')
    expect(formatKmDecimalUnit(-0.04)).toBe('0,0 km')
  })

  it('keeps a trailing zero', () => {
    expect(formatKmDecimalUnit(12)).toBe('12,0 km')
  })
})

describe('formatSpeedKmh', () => {
  it('adds the unit', () => {
    expect(formatSpeedKmh(54.46)).toBe('54,5 km/t')
    expect(formatSpeedKmh(null)).toBe('0,0 km/t')
  })
})
