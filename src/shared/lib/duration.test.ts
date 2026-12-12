import { describe, expect, it } from 'vitest'
import { formatDuration } from '@/shared/lib/duration.ts'

describe('formatDuration', () => {
  it('writes hours and minutes', () => {
    expect(formatDuration(454)).toBe('7 t 34 min')
  })

  it('leaves out zero minutes or zero hours', () => {
    expect(formatDuration(60)).toBe('1 t')
    expect(formatDuration(45)).toBe('45 min')
  })

  it('rounds to whole minutes and handles nothing', () => {
    expect(formatDuration(44.6)).toBe('45 min')
    expect(formatDuration(59.5)).toBe('1 t')
    expect(formatDuration(0)).toBe('0 min')
    expect(formatDuration(null)).toBe('0 min')
    expect(formatDuration(-5)).toBe('0 min')
  })
})
