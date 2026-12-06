import { cardsOf, type MonthCard } from '@/features/calendar/lib/month-model.ts'
import type { ReservationList } from '@/features/reservations/index.ts'
import { monthWindow } from '@/shared/lib/dates.ts'

/** The previous cards of one month; `month` is its first day (`yyyy-MM-01`). */
export interface ListMonth {
  month: string
  cards: MonthCard[]
}

/** The sections of the list view. Empty sections are left to the view not to draw. */
export interface ListSections {
  current: MonthCard[]
  next: MonthCard[]
  months: ListMonth[]
}

/**
 * The list view's sections: the current reservation, the next ones (soonest first) and the
 * previous ones grouped by the month they started in, newest month first and newest visit first
 * inside a month. A stay that crosses a month edge appears once, in its start month. The state
 * comes from the group the API put a reservation in, as in the month view.
 *
 * @example
 * listSectionsOf(groups).months[0] // { month: '2026-11-01', cards: [...] }
 */
export function listSectionsOf(groups: ReservationList): ListSections {
  const cards = cardsOf(groups)
  const months: ListMonth[] = []
  // Newest first: the chronological cards walked backwards, so cards of a month are adjacent.
  for (const card of cards.filter(({ kind }) => kind === 'past').reverse()) {
    const month = monthWindow(card.reservation.startDate).from
    const last = months.at(-1)
    if (last?.month === month) {
      last.cards.push(card)
    } else {
      months.push({ month, cards: [card] })
    }
  }
  return {
    current: cards.filter(({ kind }) => kind === 'current'),
    next: cards.filter(({ kind }) => kind === 'next'),
    months,
  }
}
