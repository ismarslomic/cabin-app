import type { MonthCard } from '@/features/calendar/lib/month-model.ts'
import { ReservationCard } from '@/features/reservations/index.ts'

interface ReservationCardsProps {
  cards: MonthCard[]
  /** Makes the cards tappable. Left out when the user may not edit. */
  onEdit?: (reservationId: string) => void
}

// A card for every reservation, the same in the month and the list view.
export default function ReservationCards({ cards, onEdit }: ReservationCardsProps) {
  return cards.map(({ reservation, kind, title, statusText }) => (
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
  ))
}
