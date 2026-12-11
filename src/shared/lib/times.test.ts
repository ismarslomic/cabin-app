import { describe, expect, it } from 'vitest'
import {
  formatInstantRange,
  instantToOslo,
  isTimeBefore,
  isTimeOfDay,
  osloToInstant,
} from '@/shared/lib/times.ts'

describe('osloToInstant', () => {
  it('converts Oslo times to UTC in winter and summer', () => {
    expect(osloToInstant('2026-01-10', '16:00')).toBe('2026-01-10T15:00:00Z')
    expect(osloToInstant('2026-07-10', '16:00')).toBe('2026-07-10T14:00:00Z')
  })

  it('handles the days the clocks change', () => {
    expect(osloToInstant('2026-03-29', '13:00')).toBe('2026-03-29T11:00:00Z')
    expect(osloToInstant('2026-10-25', '13:00')).toBe('2026-10-25T12:00:00Z')
    // 02:30 does not exist on 2026-03-29: it becomes 03:30 (01:30Z) on the same UTC day.
    expect(osloToInstant('2026-03-29', '02:30')).toBe('2026-03-29T01:30:00Z')
  })
})

describe('isTimeOfDay', () => {
  it('accepts exactly HH:mm', () => {
    expect(isTimeOfDay('00:00')).toBe(true)
    expect(isTimeOfDay('23:59')).toBe(true)
    expect(isTimeOfDay('24:00')).toBe(false)
    expect(isTimeOfDay('12:60')).toBe(false)
    expect(isTimeOfDay('9:00')).toBe(false)
    expect(isTimeOfDay('')).toBe(false)
  })
})

describe('isTimeBefore', () => {
  it('compares times of day', () => {
    expect(isTimeBefore('01:59', '02:00')).toBe(true)
    expect(isTimeBefore('02:00', '02:00')).toBe(false)
    expect(isTimeBefore('13:00', '02:00')).toBe(false)
  })
})

describe('instantToOslo', () => {
  it('converts UTC instants to Oslo in winter and summer', () => {
    expect(instantToOslo('2026-01-10T15:00:00Z')).toEqual({ date: '2026-01-10', time: '16:00' })
    expect(instantToOslo('2026-07-10T14:00:00Z')).toEqual({ date: '2026-07-10', time: '16:00' })
  })

  it('moves to the next Oslo day after 23:00 UTC (winter) and 22:00 UTC (summer)', () => {
    expect(instantToOslo('2026-03-28T23:30:00Z')).toEqual({ date: '2026-03-29', time: '00:30' })
    expect(instantToOslo('2026-07-10T22:30:00Z')).toEqual({ date: '2026-07-11', time: '00:30' })
  })

  it('reads a time between 00:00 and 02:00 in Oslo', () => {
    expect(instantToOslo('2026-01-09T23:30:00Z')).toEqual({ date: '2026-01-10', time: '00:30' })
    expect(instantToOslo('2026-01-10T00:59:00Z')).toEqual({ date: '2026-01-10', time: '01:59' })
  })

  it('handles the day the clocks go back', () => {
    // 00:30Z is 02:30 CEST; 01:30Z is 02:30 CET: the same wall-clock time twice.
    expect(instantToOslo('2026-10-25T00:30:00Z')).toEqual({ date: '2026-10-25', time: '02:30' })
    expect(instantToOslo('2026-10-25T01:30:00Z')).toEqual({ date: '2026-10-25', time: '02:30' })
  })

  it('drops the seconds, so the instant does not round-trip', () => {
    const { date, time } = instantToOslo('2026-01-10T15:00:42Z')
    expect(osloToInstant(date, time)).toBe('2026-01-10T15:00:00Z')
  })
})

describe('formatInstantRange', () => {
  const today = '2026-12-11'

  it('writes the date once for a period within one Oslo day', () => {
    expect(formatInstantRange('2026-12-04T08:20:00Z', '2026-12-04T08:53:00Z', today)).toBe(
      'fre 4. des. 09:20–09:53',
    )
  })

  it('writes both dates when the period crosses midnight in Oslo', () => {
    expect(formatInstantRange('2026-12-04T22:50:00Z', '2026-12-04T23:10:00Z', today)).toBe(
      'fre 4. des. 23:50 – lør 5. des. 00:10',
    )
  })

  it('uses the Oslo date, not the UTC date', () => {
    // 23:30 UTC is 00:30 the next day in Oslo (winter).
    expect(formatInstantRange('2026-12-04T23:30:00Z', '2026-12-05T00:10:00Z', today)).toBe(
      'lør 5. des. 00:30–01:10',
    )
  })

  it('adds the year for another year than today', () => {
    expect(formatInstantRange('2025-12-04T08:20:00Z', '2025-12-04T08:53:00Z', today)).toBe(
      'tor 4. des. 2025 09:20–09:53',
    )
  })
})
