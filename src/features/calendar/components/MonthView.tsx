import { Block, Link } from 'framework7-react'
import { useRef, type Ref } from 'react'
import MonthCalendar, {
  type MonthCalendarHandle,
} from '@/features/calendar/components/MonthCalendar.tsx'
import { stayOnDay, type MonthCard, type Stay } from '@/features/calendar/lib/month-model.ts'
import { ReservationCard, ReservationCardSkeleton } from '@/features/reservations/index.ts'
import { monthName } from '@/shared/lib/dates.ts'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import './MonthView.css'

export type MonthList =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; cards: MonthCard[] }

interface MonthViewProps {
  /** The month the cards are for, as its first day (`yyyy-MM-01`). */
  month: string
  /** The stays drawn in the grid. They can be those of the previous month while this one loads. */
  stays: Stay[]
  list: MonthList
  /** Whether another month than today's is shown: then "I dag" is offered above the grid. */
  awayFromToday: boolean
  onToday: () => void
  calendarRef: Ref<MonthCalendarHandle>
  onMonthChange: (month: string) => void
  /** Makes the cards tappable. Left out when the user may not edit. */
  onEdit?: (reservationId: string) => void
  onRetry: () => void
}

// The "Måned" view: the month grid with the stays as pills, and a card for every stay of the month.
export default function MonthView({
  month,
  stays,
  list,
  awayFromToday,
  onToday,
  calendarRef,
  onMonthChange,
  onEdit,
  onRetry,
}: MonthViewProps) {
  const root = useRef<HTMLDivElement>(null)

  // A tap on a day of a stay scrolls to that stay's card. Looked up inside this view: the Home page
  // can be mounted too and shows cards with the same ids.
  const scrollToStay = (day: string) => {
    const reservationId = stayOnDay(stays, day)
    if (!reservationId) return
    const cards = root.current?.querySelectorAll<HTMLElement>('[data-reservation-id]') ?? []
    const card = Array.from(cards).find((item) => item.dataset.reservationId === reservationId)
    card?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div ref={root} className="month-view">
      {awayFromToday && (
        <div className="month-today">
          <Link onClick={onToday}>I dag</Link>
        </div>
      )}
      <Block strong inset className="month-grid">
        <MonthCalendar
          ref={calendarRef}
          stays={stays}
          onMonthChange={onMonthChange}
          onDayTap={scrollToStay}
        />
      </Block>
      <div className="month-cards">
        {list.status === 'loading' && (
          <>
            <ReservationCardSkeleton />
            <ReservationCardSkeleton />
          </>
        )}
        {list.status === 'error' && (
          <ErrorState message="Kunne ikke hente besøkene." onRetry={onRetry} />
        )}
        {list.status === 'ready' && list.cards.length === 0 && (
          <Block className="text-align-center">
            <p>Ingen besøk i {monthName(month)}</p>
          </Block>
        )}
        {list.status === 'ready' &&
          list.cards.map(({ reservation, kind, title, statusText }) => (
            <ReservationCard
              key={reservation.id}
              reservationId={reservation.id}
              title={title}
              kind={kind}
              startDate={reservation.startDate}
              endDate={reservation.endDate}
              guests={reservation.guests}
              statusText={statusText}
              order={reservation.reservationOrderInYear}
              onEdit={onEdit}
            />
          ))}
      </div>
    </div>
  )
}
