import { describe, expect, it } from 'vitest'
import type { Reservation } from '@/features/reservations/api/types.ts'
import type { DraftPeriod } from '@/features/reservations/lib/draft.ts'
import { periodIssueText } from '@/features/reservations/lib/period-issue.ts'

const TODAY = '2026-11-23'
const period: DraftPeriod = {
  startDate: '2026-11-27',
  endDate: '2026-11-29',
  arrivalTime: '16:00',
  departureTime: '13:00',
}
const booked = [
  { id: 'r1', startTime: '2026-11-26T15:00:00Z', endTime: '2026-11-30T12:00:00Z' },
] as Reservation[]

describe('periodIssueText', () => {
  it('is undefined for a period that can be sent', () => {
    expect(periodIssueText(period, TODAY, [])).toBeUndefined()
  })

  it('names a problem with the dates', () => {
    expect(periodIssueText(period, TODAY, booked)).toBe(
      'Perioden overlapper en annen reservasjon. Velg andre datoer.',
    )
  })

  it('names a problem the server reported', () => {
    expect(periodIssueText(period, TODAY, [], 'TOO_LONG')).toBe(
      'Et opphold kan ikke være lengre enn 60 netter.',
    )
  })

  it('names a time that is not allowed, after the dates', () => {
    const early = { ...period, arrivalTime: '01:30' }
    expect(periodIssueText(early, TODAY, [])).toBe('Velg et tidspunkt mellom 02:00 og 23:59.')
    expect(periodIssueText(early, TODAY, booked)).toContain('overlapper')
  })

  describe('while the period is unchanged', () => {
    const legacy: DraftPeriod = {
      startDate: '2026-12-01',
      endDate: '2027-02-15',
      arrivalTime: '01:00',
      departureTime: '13:00',
    }

    it('skips the range rules and the time of day', () => {
      expect(periodIssueText(legacy, TODAY, [])).toBeDefined()
      expect(periodIssueText(legacy, TODAY, [], undefined, legacy)).toBeUndefined()
    })

    it('still reports an overlap and an end before the start', () => {
      const overlapping = [
        { id: 'r1', startTime: '2026-12-10T15:00:00Z', endTime: '2026-12-12T12:00:00Z' },
      ] as Reservation[]
      expect(periodIssueText(legacy, TODAY, overlapping, undefined, legacy)).toContain('overlapper')
      const backwards = { ...legacy, endDate: '2026-11-30' }
      expect(periodIssueText(backwards, TODAY, [], undefined, backwards)).toContain('etter')
    })

    it('still shows a problem the server reported', () => {
      expect(periodIssueText(legacy, TODAY, [], 'OVERLAP', legacy)).toContain('overlapper')
    })

    it('applies every rule again once the period differs', () => {
      const changed = { ...legacy, arrivalTime: '16:00' }
      expect(periodIssueText(changed, TODAY, [], undefined, legacy)).toContain('60 netter')
    })
  })
})
