import { List, ListItem } from 'framework7-react'
import AvatarStack from '@/features/home/components/AvatarStack.tsx'
import type { ReservationGuest } from '@/features/home/api/stats-api.ts'
import { formatDateRange, todayInOslo } from '@/shared/lib/dates.ts'
import './ReservationCard.css'

interface ReservationCardProps {
  /** Id of the reservation, handed back to `onEdit`. */
  reservationId: string
  /** Card title: "Gjeldende besøk" or "Neste besøk". */
  title: string
  /** Picks the status color: green for the current reservation, blue for the next one. */
  kind: 'current' | 'next'
  startDate: string
  endDate: string
  guests: ReservationGuest[]
  statusText: string
  /** Number of the reservation among those that started in the same year, from 1. */
  order: number
  /** Makes the whole card tappable. Left out when the user may not edit. */
  onEdit?: (reservationId: string) => void
}

// Guests of the current reservation are dimmed when they are not at the cabin today; the next
// reservation has not started, so none of its guests is.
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
    <List strong inset mediaList className={`reservation-card reservation-card-${kind}`}>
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
        <span slot="header" className="reservation-heading">
          <span className="reservation-dot" aria-hidden="true" />
          {title}
          <span className="reservation-order">#{order}</span>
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
