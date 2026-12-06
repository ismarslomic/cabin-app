import { describe, expect, it } from 'vitest'
import { listSectionsOf } from '@/features/calendar/lib/list-model.ts'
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

const ids = (cards: { reservation: Reservation }[]) => cards.map((card) => card.reservation.id)

describe('listSectionsOf', () => {
  it('gives empty sections when there are no reservations', () => {
    expect(listSectionsOf(reservationList())).toEqual({ current: [], next: [], months: [] })
  })

  it('gives only months when there are only previous reservations', () => {
    const sections = listSectionsOf(
      reservationList<Reservation>({ previous: [reservation('p', '2026-11-05', '2026-11-07')] }),
    )

    expect(sections.current).toEqual([])
    expect(sections.next).toEqual([])
    expect(sections.months.map(({ month }) => month)).toEqual(['2026-11-01'])
  })

  it('gives only current and next when there are no previous reservations', () => {
    const sections = listSectionsOf(
      reservationList<Reservation>({
        current: [reservation('c', '2026-12-04', '2026-12-06')],
        next: [reservation('n', '2026-12-20', '2026-12-22')],
      }),
    )

    expect(ids(sections.current)).toEqual(['c'])
    expect(ids(sections.next)).toEqual(['n'])
    expect(sections.months).toEqual([])
  })

  it('lists the next reservations soonest first', () => {
    const sections = listSectionsOf(
      reservationList<Reservation>({
        next: [
          reservation('n2', '2026-12-20', '2026-12-22'),
          reservation('n1', '2026-12-10', '2026-12-12'),
        ],
      }),
    )

    expect(ids(sections.next)).toEqual(['n1', 'n2'])
  })

  it('groups previous reservations by month, newest month and newest visit first', () => {
    const sections = listSectionsOf(
      reservationList<Reservation>({
        previous: [
          reservation('a', '2026-09-01', '2026-09-03'),
          reservation('b', '2026-11-02', '2026-11-04'),
          reservation('c', '2026-11-20', '2026-11-22'),
          reservation('d', '2026-10-10', '2026-10-12'),
        ],
      }),
    )

    expect(sections.months.map(({ month, cards }) => [month, ids(cards)])).toEqual([
      ['2026-11-01', ['c', 'b']],
      ['2026-10-01', ['d']],
      ['2026-09-01', ['a']],
    ])
  })

  it('keeps a month of an earlier year apart from the same month of this year', () => {
    const sections = listSectionsOf(
      reservationList<Reservation>({
        previous: [
          reservation('old', '2025-12-28', '2025-12-30'),
          reservation('new', '2026-01-02', '2026-01-04'),
          reservation('dec', '2026-12-01', '2026-12-03'),
        ],
      }),
    )

    expect(sections.months.map(({ month }) => month)).toEqual([
      '2026-12-01',
      '2026-01-01',
      '2025-12-01',
    ])
  })

  it('puts a stay that crosses a month edge in its start month only', () => {
    const sections = listSectionsOf(
      reservationList<Reservation>({ previous: [reservation('x', '2026-10-30', '2026-11-02')] }),
    )

    expect(sections.months.map(({ month, cards }) => [month, ids(cards)])).toEqual([
      ['2026-10-01', ['x']],
    ])
  })

  it('gives each card its state and text from the month model', () => {
    const [month] = listSectionsOf(
      reservationList<Reservation>({ previous: [reservation('p', '2026-11-05', '2026-11-07')] }),
    ).months

    expect(month?.cards[0]).toMatchObject({
      kind: 'past',
      title: 'Tidligere besøk',
      statusText: '2 netter',
    })
  })
})
