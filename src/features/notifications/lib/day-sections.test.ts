import { describe, expect, it } from 'vitest'
import { daySectionsOf } from '@/features/notifications/lib/day-sections.ts'
import { notification } from '@/test/notification.ts'

describe('daySectionsOf', () => {
  it('is empty without notifications', () => {
    expect(daySectionsOf([], '2026-12-20')).toEqual([])
  })

  it('groups by the Oslo day of the last occurrence and keeps the order', () => {
    const a = notification({ id: 1, lastOccurredTime: '2026-12-20T10:00:00Z' })
    const b = notification({ id: 2, lastOccurredTime: '2026-12-20T08:00:00Z' })
    const c = notification({ id: 3, lastOccurredTime: '2026-12-19T09:00:00Z' })
    const d = notification({ id: 4, lastOccurredTime: '2026-12-04T09:00:00Z' })

    expect(daySectionsOf([a, b, c, d], '2026-12-20')).toEqual([
      { date: '2026-12-20', label: 'I dag', notifications: [a, b] },
      { date: '2026-12-19', label: 'I går', notifications: [c] },
      { date: '2026-12-04', label: 'fre 4. des.', notifications: [d] },
    ])
  })

  it('uses the Oslo day, not the UTC day', () => {
    // 23:30 UTC on the 19th is 00:30 on the 20th in Oslo.
    const late = notification({ lastOccurredTime: '2026-12-19T23:30:00Z' })

    expect(daySectionsOf([late], '2026-12-20')[0]).toMatchObject({
      date: '2026-12-20',
      label: 'I dag',
    })
  })
})
