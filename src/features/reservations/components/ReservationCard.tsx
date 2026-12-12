import { List, ListItem } from 'framework7-react'
import type { CardGuest } from '@/features/reservations/api/types.ts'
import AvatarStack from '@/features/reservations/components/AvatarStack.tsx'
import { formatDateRange, todayInOslo } from '@/shared/lib/dates.ts'
import '@/shared/ui/state-card.css'
import './ReservationCard.css'

interface ReservationCardProps {
  /** Id of the reservation, handed back to `onEdit`. */
  reservationId: string
  /** Card title: "Gjeldende besøk", "Neste besøk" or "Tidligere besøk". */
  title: string
  /** Picks the status color: green for the current reservation, blue for a future one, gray for a past one. */
  kind: 'current' | 'next' | 'past'
  startDate: string
  endDate: string
  guests: CardGuest[]
  statusText: string
  /** Number of the reservation among those that started in the same year, from 1. */
  order: number
  /** Makes the whole card tappable. Left out when the user may not edit. */
  onEdit?: (reservationId: string) => void
}

// Guests of the current reservation are dimmed when they are not at the cabin today; a next or past
// reservation is not today's, so none of its guests is.
function dimDate(kind: ReservationCardProps['kind'], today: string): string | undefined {
  return kind === 'current' ? today : undefined
}

// One reservation: titled with its state, dates, colored status line and the guests' photos.
export default function ReservationCard({
  reservationId,
  title,
  kind,
  startDate,
  endDate,
  guests,
  statusText,
  order,
  onEdit,
}: ReservationCardProps) {
  const today = todayInOslo()
  return (
    <List
      strong
      inset
      mediaList
      className={`state-card state-card-${kind} reservation-card`}
      data-reservation-id={reservationId}
    >
      <ListItem
        title={formatDateRange(startDate, endDate, today)}
        link={onEdit ? '#' : undefined}
        onClick={
          onEdit
            ? () => {
                onEdit(reservationId)
              }
            : undefined
        }
      >
        <span slot="header" className="state-card-heading">
          <span className="state-card-dot" aria-hidden="true" />
          {title}
          <span className="state-card-order">#{order}</span>
        </span>
        <span slot="footer" className="reservation-status">
          {statusText}
        </span>
        <span slot="after">
          <AvatarStack guests={guests} today={dimDate(kind, today)} />
        </span>
      </ListItem>
    </List>
  )
}
