import { describe, expect, it } from 'vitest'
import {
  addDays,
  addYears,
  currentYearInOslo,
  formatDate,
  formatDateRange,
  fromIsoDate,
  isDateWithin,
  formatMonthYear,
  isoWeekday,
  isSameMonth,
  monthName,
  monthWindow,
  nightsBetween,
  nightsLabel,
  formatRelativeOslo,
  relativeDayLabel,
  toIsoDate,
  todayInOslo,
} from '@/shared/lib/dates.ts'

describe('dates', () => {
  it('adds days across month and year borders', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('adds years and keeps 29 February valid', () => {
    expect(addYears('2026-11-23', 2)).toBe('2028-11-23')
    expect(addYears('2028-02-29', 2)).toBe('2030-02-28')
  })

  it('checks that a date is within two dates, both ends included', () => {
    expect(isDateWithin('2026-12-05', '2026-12-04', '2026-12-06')).toBe(true)
    expect(isDateWithin('2026-12-04', '2026-12-04', '2026-12-06')).toBe(true)
    expect(isDateWithin('2026-12-06', '2026-12-04', '2026-12-06')).toBe(true)
    expect(isDateWithin('2026-12-03', '2026-12-04', '2026-12-06')).toBe(false)
    expect(isDateWithin('2026-12-07', '2026-12-04', '2026-12-06')).toBe(false)
  })

  it('numbers weekdays from Monday 1 to Sunday 7', () => {
    expect(isoWeekday('2026-11-23')).toBe(1)
    expect(isoWeekday('2026-11-27')).toBe(5)
    expect(isoWeekday('2026-11-29')).toBe(7)
  })

  it('counts nights', () => {
    expect(nightsBetween('2026-11-27', '2026-11-29')).toBe(2)
    expect(nightsBetween('2026-03-28', '2026-03-30')).toBe(2)
  })

  it('writes nights in the singular and the plural', () => {
    expect(nightsLabel(1)).toBe('1 natt')
    expect(nightsLabel(2)).toBe('2 netter')
  })

  it('converts between Date and yyyy-MM-dd with local components', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(toIsoDate(fromIsoDate('2026-11-23'))).toBe('2026-11-23')
  })

  it('finds today in Oslo, not in UTC', () => {
    expect(todayInOslo(new Date('2026-11-22T23:30:00Z'))).toBe('2026-11-23')
    expect(todayInOslo(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01')
    expect(todayInOslo(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02')
  })
})

describe('currentYearInOslo', () => {
  it('is the year in Oslo, which is ahead of UTC at New Year', () => {
    expect(currentYearInOslo(new Date('2026-12-31T22:59:00Z'))).toBe(2026)
    expect(currentYearInOslo(new Date('2026-12-31T23:00:00Z'))).toBe(2027)
    expect(currentYearInOslo(new Date('2026-06-15T12:00:00Z'))).toBe(2026)
  })
})

describe('formatDate', () => {
  it('writes weekday, day and month, without the year in the current year', () => {
    expect(formatDate('2026-11-27', '2026-11-23')).toBe('fre 27. nov.')
    expect(formatDate('2026-12-06', '2026-11-23')).toBe('søn 6. des.')
  })

  it('adds the year to a date outside the current year', () => {
    expect(formatDate('2027-01-02', '2026-11-23')).toBe('lør 2. jan. 2027')
    expect(formatDate('2025-10-31', '2026-11-23')).toBe('fre 31. okt. 2025')
  })

  it('uses the library month names', () => {
    expect(formatDate('2026-03-05', '2026-01-01')).toBe('tor 5. mars')
    expect(formatDate('2026-06-05', '2026-01-01')).toBe('fre 5. juni')
  })
})

describe('formatDateRange', () => {
  it('writes both dates', () => {
    expect(formatDateRange('2026-10-31', '2026-11-02', '2026-10-31')).toBe(
      'lør 31. okt. – man 2. nov.',
    )
  })

  it('adds the year to a date outside the current year', () => {
    expect(formatDateRange('2026-12-30', '2027-01-02', '2026-10-31')).toBe(
      'ons 30. des. – lør 2. jan. 2027',
    )
  })

  it('writes the year once when both dates are in the same year outside the current one', () => {
    expect(formatDateRange('2025-12-05', '2025-12-07', '2026-12-06')).toBe(
      'fre 5. des. – søn 7. des. 2025',
    )
  })

  it('writes the year on both dates when they are in different years outside the current one', () => {
    expect(formatDateRange('2024-12-30', '2025-01-02', '2026-12-06')).toBe(
      'man 30. des. 2024 – tor 2. jan. 2025',
    )
  })

  it('writes the year on the start date when only the end date is in the current year', () => {
    expect(formatDateRange('2026-12-30', '2027-01-02', '2027-01-01')).toBe(
      'ons 30. des. 2026 – lør 2. jan.',
    )
  })
})

describe('monthWindow', () => {
  it('ends at the first day of the next month, also across a year', () => {
    expect(monthWindow('2026-12-15')).toEqual({ from: '2026-12-01', to: '2027-01-01' })
    expect(monthWindow('2026-11-30')).toEqual({ from: '2026-11-01', to: '2026-12-01' })
  })

  it('handles a 31-day month, and February with and without a leap day', () => {
    expect(monthWindow('2026-10-31')).toEqual({ from: '2026-10-01', to: '2026-11-01' })
    expect(monthWindow('2026-02-01')).toEqual({ from: '2026-02-01', to: '2026-03-01' })
    expect(monthWindow('2028-02-29')).toEqual({ from: '2028-02-01', to: '2028-03-01' })
  })
})

describe('monthName', () => {
  it('names the month in Norwegian, in lower case', () => {
    expect(monthName('2026-12-15')).toBe('desember')
    expect(monthName('2026-05-01')).toBe('mai')
  })
})

describe('formatMonthYear', () => {
  it('writes the month in lower case and always the year', () => {
    expect(formatMonthYear('2026-11-15')).toBe('november 2026')
    expect(formatMonthYear('2027-01-01')).toBe('januar 2027')
    expect(formatMonthYear('2026-05-31')).toBe('mai 2026')
  })
})

describe('isSameMonth', () => {
  it('compares months, also across years', () => {
    expect(isSameMonth('2026-12-01', '2026-12-31')).toBe(true)
    expect(isSameMonth('2026-11-30', '2026-12-01')).toBe(false)
    expect(isSameMonth('2026-12-15', '2027-12-15')).toBe(false)
  })
})

describe('relativeDayLabel', () => {
  it('writes yesterday, today and tomorrow as words', () => {
    expect(relativeDayLabel('2026-11-23', '2026-11-23')).toBe('I dag')
    expect(relativeDayLabel('2026-11-22', '2026-11-23')).toBe('I går')
    expect(relativeDayLabel('2026-11-24', '2026-11-23')).toBe('I morgen')
  })

  it('finds yesterday and tomorrow across a month and a year boundary', () => {
    expect(relativeDayLabel('2026-10-31', '2026-11-01')).toBe('I går')
    expect(relativeDayLabel('2025-12-31', '2026-01-01')).toBe('I går')
    expect(relativeDayLabel('2027-01-01', '2026-12-31')).toBe('I morgen')
  })

  it('writes the words without a capital inside a sentence', () => {
    expect(relativeDayLabel('2026-11-23', '2026-11-23', { inSentence: true })).toBe('i dag')
    expect(relativeDayLabel('2026-11-20', '2026-11-23', { inSentence: true })).toBe('fre 20. nov.')
  })

  it('writes every other day as formatDate does', () => {
    expect(relativeDayLabel('2026-11-20', '2026-11-23')).toBe('fre 20. nov.')
    expect(relativeDayLabel('2026-11-25', '2026-11-23')).toBe('ons 25. nov.')
    expect(relativeDayLabel('2026-11-01', '2026-11-23')).toBe('søn 1. nov.')
    expect(relativeDayLabel('2025-12-31', '2026-11-23')).toBe('ons 31. des. 2025')
  })
})

describe('formatRelativeOslo', () => {
  it('writes the day words without a capital inside a sentence', () => {
    const options = { inSentence: true }
    expect(formatRelativeOslo(new Date('2026-12-20T08:32:00Z'), '2026-12-20', options)).toBe(
      'i dag',
    )
    expect(formatRelativeOslo(new Date('2026-12-19T08:32:00Z'), '2026-12-20', options)).toBe(
      'i går',
    )
    expect(formatRelativeOslo(new Date('2026-12-21T08:32:00Z'), '2026-12-20', options)).toBe(
      'i morgen',
    )
    // Other days are written the same either way.
    expect(formatRelativeOslo(new Date('2026-12-04T08:32:00Z'), '2026-12-20', options)).toBe(
      'fre 4. des.',
    )
  })

  it('adds the Oslo time only when asked', () => {
    const moment = new Date('2026-12-21T08:32:00Z')
    expect(formatRelativeOslo(moment, '2026-12-20', { withTime: true })).toBe('I morgen 09:32')
    expect(formatRelativeOslo(moment, '2026-12-20')).toBe('I morgen')
    expect(formatRelativeOslo(new Date('2026-12-04T08:32:00Z'), '2026-12-20')).toBe('fre 4. des.')
  })
})
