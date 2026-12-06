import { Block, BlockTitle } from 'framework7-react'
import ReservationCards from '@/features/calendar/components/ReservationCards.tsx'
import ReservationsStatus from '@/features/calendar/components/ReservationsStatus.tsx'
import type { ListSections } from '@/features/calendar/lib/list-model.ts'
import type { MonthCard } from '@/features/calendar/lib/month-model.ts'
import { formatMonthYear } from '@/shared/lib/dates.ts'

export type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; sections: ListSections }

interface ListViewProps {
  state: ListState
  /** Makes the cards tappable. Left out when the user may not edit. */
  onEdit?: (reservationId: string) => void
  onRetry: () => void
}

interface SectionProps {
  title: string
  cards: MonthCard[]
  onEdit?: (reservationId: string) => void
}

// A section: its header with the count, then its cards.
function Section({ title, cards, onEdit }: SectionProps) {
  return (
    <section className="list-section">
      <BlockTitle>
        {title} ({cards.length})
      </BlockTitle>
      <ReservationCards cards={cards} onEdit={onEdit} />
    </section>
  )
}

// The "Liste" view: the reservations as cards without the grid, in sections. "Pågår nå" and "Neste"
// are drawn only when they have a reservation; the previous ones follow, a section per month.
export default function ListView({ state, onEdit, onRetry }: ListViewProps) {
  if (state.status !== 'ready') {
    return (
      <div className="list-view">
        <ReservationsStatus state={state} onRetry={onRetry} />
      </div>
    )
  }
  const { current, next, months } = state.sections
  if (current.length === 0 && next.length === 0 && months.length === 0) {
    return (
      <div className="list-view">
        <Block className="text-align-center">
          <p>Ingen besøk</p>
        </Block>
      </div>
    )
  }
  return (
    <div className="list-view">
      {current.length > 0 && <Section title="Pågår nå" cards={current} onEdit={onEdit} />}
      {next.length > 0 && <Section title="Neste" cards={next} onEdit={onEdit} />}
      {months.map(({ month, cards }) => (
        <Section
          key={month}
          title={`Besøk i ${formatMonthYear(month)}`}
          cards={cards}
          onEdit={onEdit}
        />
      ))}
    </div>
  )
}
