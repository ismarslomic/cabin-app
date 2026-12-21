import { describe, expect, it } from 'vitest'
import { isInFilter, sectionsOf } from '@/features/notifications/lib/notification-sections.ts'
import { notification } from '@/test/notification.ts'

const READ = '2026-12-20T09:00:00Z'

describe('isInFilter', () => {
  // The visibility matrix: category, status, read state, then Aktuelt, Uleste, Alle.
  it.each([
    ['TECHNICAL', 'OPEN', null, true, true],
    ['TECHNICAL', 'OPEN', READ, true, false],
    ['TECHNICAL', 'RESOLVED', null, false, true],
    ['TECHNICAL', 'RESOLVED', READ, false, false],
    ['FUNCTIONAL', 'OPEN', null, true, true],
    ['FUNCTIONAL', 'OPEN', READ, false, false],
  ] as const)(
    '%s %s read=%s: current %s, unread %s, all always',
    (category, status, readTime, current, unread) => {
      const item = { category, status, readTime }

      expect(isInFilter(item, 'current')).toBe(current)
      expect(isInFilter(item, 'unread')).toBe(unread)
      expect(isInFilter(item, 'all')).toBe(true)
    },
  )
})

describe('sectionsOf', () => {
  const open = notification({ id: 1, lastOccurredTime: '2026-12-20T08:00:00Z' })
  const openRead = notification({ id: 2, readTime: READ, lastOccurredTime: '2026-12-20T09:00:00Z' })
  const message = notification({ id: 3, category: 'FUNCTIONAL', code: 'SKI_RIDE_STATS_NEW' })
  const messageRead = notification({ id: 4, category: 'FUNCTIONAL', readTime: READ })
  const resolved = notification({ id: 5, status: 'RESOLVED' })
  const all = [resolved, messageRead, message, openRead, open]

  const shape = (filter: Parameters<typeof sectionsOf>[1]) =>
    sectionsOf(all, filter).map((section) => [
      section.title,
      section.notifications.map((item) => item.id),
    ])

  it('shows open problems and unread messages under Aktuelt', () => {
    expect(shape('current')).toEqual([
      ['Åpne problemer', [2, 1]],
      ['Uleste meldinger', [3]],
    ])
  })

  it('shows everything unread under Uleste, resolved problems last', () => {
    expect(shape('unread')).toEqual([
      ['Åpne problemer', [1]],
      ['Meldinger', [3]],
      ['Løste problemer', [5]],
    ])
  })

  it('shows everything under Alle in the three sections', () => {
    expect(shape('all')).toEqual([
      ['Åpne problemer', [2, 1]],
      ['Meldinger', [4, 3]],
      ['Løste problemer', [5]],
    ])
  })

  it('leaves out a section with nothing in it', () => {
    expect(sectionsOf([resolved], 'current')).toEqual([])
    expect(sectionsOf([], 'all')).toEqual([])
  })

  it('sorts a section by the last occurrence, then by id, both newest first', () => {
    const same = '2026-12-20T07:00:00Z'
    const items = [
      notification({ id: 7, lastOccurredTime: same }),
      notification({ id: 9, lastOccurredTime: same }),
      notification({ id: 8, lastOccurredTime: '2026-12-20T10:00:00Z' }),
    ]

    expect(sectionsOf(items, 'all')[0]?.notifications.map((item) => item.id)).toEqual([8, 9, 7])
  })

  it('does not change the order of the list it was given', () => {
    const items = [open, openRead]

    sectionsOf(items, 'all')

    expect(items).toEqual([open, openRead])
  })
})
