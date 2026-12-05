import { describe, expect, it } from 'vitest'
import {
  cardsOf,
  rangesClasses,
  stayOnDay,
  stays,
  type Stay,
} from '@/features/calendar/lib/month-model.ts'
import type { Reservation } from '@/features/reservations/index.ts'
import { reservationList } from '@/test/reservation-list.ts'

function reservation(id: string, startDate: string, endDate: string, extra = {}): Reservation {
  return {
    id,
    startDate,
    endDate,
    remainingNights: 0,
    daysUntil: 0,
    reservationOrderInYear: 1,
    guests: [],
    ...extra,
  } as unknown as Reservation
}

const stay = (
  id: string,
  startDate: string,
  endDate: string,
  kind: Stay['kind'] = 'next',
): Stay => ({
  reservationId: id,
  startDate,
  endDate,
  kind,
})

describe('cardsOf', () => {
  it('lists every reservation chronologically with its title and status line', () => {
    const groups = reservationList<Reservation>({
      previous: [reservation('p', '2026-12-01', '2026-12-03')],
      current: [reservation('c', '2026-12-04', '2026-12-06', { remainingNights: 2 })],
      next: [
        reservation('n2', '2026-12-20', '2026-12-22', { daysUntil: 15 }),
        reservation('n1', '2026-12-10', '2026-12-12', { daysUntil: 1 }),
      ],
    })

    expect(
      cardsOf(groups).map(({ reservation: r, kind, title, statusText }) => [
        r.id,
        kind,
        title,
        statusText,
      ]),
    ).toEqual([
      ['p', 'past', 'Tidligere besøk', '2 netter'],
      ['c', 'current', 'Gjeldende besøk', 'På hytta nå · 2 netter igjen'],
      ['n1', 'next', 'Neste besøk', 'I morgen'],
      ['n2', 'next', 'Neste besøk', 'Om 15 dager'],
    ])
  })

  it('says "1 natt" for a one-night past stay and keeps a stay across the month edge whole', () => {
    const cards = cardsOf(
      reservationList<Reservation>({ previous: [reservation('p', '2026-11-30', '2026-12-01')] }),
    )

    expect(cards).toHaveLength(1)
    expect(cards[0]?.statusText).toBe('1 natt')
    expect(cards[0]?.reservation.startDate).toBe('2026-11-30')
  })

  it('says "I dag" for a stay that starts today and orders equal start dates by id', () => {
    const cards = cardsOf(
      reservationList<Reservation>({
        next: [
          reservation('b', '2026-12-05', '2026-12-07', { daysUntil: 0 }),
          reservation('a', '2026-12-05', '2026-12-06', { daysUntil: 0 }),
        ],
      }),
    )

    expect(cards.map((c) => [c.reservation.id, c.statusText])).toEqual([
      ['a', 'I dag'],
      ['b', 'I dag'],
    ])
  })

  it('is empty for an empty answer', () => {
    expect(cardsOf(reservationList<Reservation>())).toEqual([])
  })
})

describe('stays', () => {
  it('gives the shared day to the later stay', () => {
    const groups = reservationList<Reservation>({
      previous: [reservation('a', '2026-12-03', '2026-12-05')],
      next: [reservation('b', '2026-12-05', '2026-12-07')],
    })

    expect(stays(groups)).toEqual([
      stay('a', '2026-12-03', '2026-12-04', 'past'),
      stay('b', '2026-12-05', '2026-12-07', 'next'),
    ])
  })

  it('cuts an earlier stay to one day, and drops one cut to zero days', () => {
    const cutToOne = reservationList<Reservation>({
      previous: [reservation('a', '2026-12-04', '2026-12-05')],
      next: [reservation('b', '2026-12-05', '2026-12-09')],
    })
    expect(stays(cutToOne).map((s) => [s.reservationId, s.startDate, s.endDate])).toEqual([
      ['a', '2026-12-04', '2026-12-04'],
      ['b', '2026-12-05', '2026-12-09'],
    ])

    const cutToZero = reservationList<Reservation>({
      previous: [reservation('a', '2026-12-05', '2026-12-05')],
      next: [reservation('b', '2026-12-05', '2026-12-09')],
    })
    expect(stays(cutToZero).map((s) => s.reservationId)).toEqual(['b'])
  })

  it('keeps a one-day stay and a stay across the month edge as they are', () => {
    const groups = reservationList<Reservation>({
      previous: [reservation('a', '2026-11-29', '2026-12-02')],
      next: [
        reservation('b', '2026-12-10', '2026-12-10'),
        reservation('c', '2026-12-30', '2027-01-02'),
      ],
    })

    expect(stays(groups).map((s) => [s.reservationId, s.startDate, s.endDate])).toEqual([
      ['a', '2026-11-29', '2026-12-02'],
      ['b', '2026-12-10', '2026-12-10'],
      ['c', '2026-12-30', '2027-01-02'],
    ])
  })
})

describe('rangesClasses', () => {
  it('draws a cap, the days between and a cap, all in the stay color', () => {
    expect(rangesClasses([stay('r', '2026-12-03', '2026-12-06', 'current')])).toEqual([
      {
        cssClass: 'calendar-day-selected-left cabin-day-current',
        range: { date: new Date(2026, 11, 3) },
      },
      {
        cssClass: 'calendar-day-selected-range cabin-day-current',
        range: { from: new Date(2026, 11, 4), to: new Date(2026, 11, 5) },
      },
      {
        cssClass: 'calendar-day-selected-right cabin-day-current',
        range: { date: new Date(2026, 11, 6) },
      },
    ])
  })

  it('has no middle entry for a two-day stay', () => {
    // 2026-12-06 is a Sunday: the model has no week logic, the CSS handles the week edge.
    const entries = rangesClasses([stay('r', '2026-12-06', '2026-12-07', 'past')])

    expect(entries.map((e) => e.cssClass)).toEqual([
      'calendar-day-selected-left cabin-day-past',
      'calendar-day-selected-right cabin-day-past',
    ])
  })

  it('draws a one-day stay as one single-day entry', () => {
    expect(rangesClasses([stay('r', '2026-12-10', '2026-12-10')])).toEqual([
      { cssClass: 'cabin-day-next cabin-day-single', range: { date: new Date(2026, 11, 10) } },
    ])
  })

  it('builds local-time dates for the first of a month', () => {
    const [entry] = rangesClasses([stay('r', '2026-12-01', '2026-12-01')])

    expect(entry?.range).toEqual({ date: new Date(2026, 11, 1) })
  })

  it('has nothing for no stays', () => {
    expect(rangesClasses([])).toEqual([])
  })

  it('draws a stay cut to one day by the shared-day rule as a single-day entry', () => {
    const groups = reservationList<Reservation>({
      previous: [reservation('a', '2026-12-04', '2026-12-05')],
      next: [reservation('b', '2026-12-05', '2026-12-07')],
    })

    expect(rangesClasses(stays(groups)).map((e) => e.cssClass)).toEqual([
      'cabin-day-past cabin-day-single',
      'calendar-day-selected-left cabin-day-next',
      'calendar-day-selected-range cabin-day-next',
      'calendar-day-selected-right cabin-day-next',
    ])
  })

  it('keeps the whole range of a stay across the month edge (Framework7 clips it)', () => {
    expect(rangesClasses([stay('r', '2026-12-30', '2027-01-02')])).toEqual([
      {
        cssClass: 'calendar-day-selected-left cabin-day-next',
        range: { date: new Date(2026, 11, 30) },
      },
      {
        cssClass: 'calendar-day-selected-range cabin-day-next',
        range: { from: new Date(2026, 11, 31), to: new Date(2027, 0, 1) },
      },
      {
        cssClass: 'calendar-day-selected-right cabin-day-next',
        range: { date: new Date(2027, 0, 2) },
      },
    ])
  })
})

describe('stayOnDay', () => {
  const items = [stay('a', '2026-12-03', '2026-12-04'), stay('b', '2026-12-05', '2026-12-07')]

  it('finds the stay of a day, the later one on a shared day', () => {
    expect(stayOnDay(items, '2026-12-03')).toBe('a')
    expect(stayOnDay(items, '2026-12-04')).toBe('a')
    expect(stayOnDay(items, '2026-12-05')).toBe('b')
    expect(stayOnDay(items, '2026-12-07')).toBe('b')
  })

  it('is undefined for a day in no stay', () => {
    expect(stayOnDay(items, '2026-12-02')).toBeUndefined()
    expect(stayOnDay(items, '2026-12-08')).toBeUndefined()
    expect(stayOnDay([], '2026-12-03')).toBeUndefined()
  })
})
