import type { TripVisit } from '@/features/driving/api/vehicle-trips-api.ts'
import { visitState } from '@/features/driving/lib/trip-model.ts'
import '@/shared/ui/state-card.css'

// The header line of a visit card: the state dot and title in the state color (set by the card's
// `visitState(...).className`) and the number of the visit in the year. The list row and the visit
// page both put it in the `header` slot of their `ListItem`.
// `slot` is the Framework7 slot the element goes in: it reads it from the element's props.
export default function VisitHeading({ visit, slot }: { visit: TripVisit; slot?: 'header' }) {
  return (
    <span slot={slot} className="state-card-heading">
      <span className="state-card-dot" aria-hidden="true" />
      {visitState(visit.status).label}
      <span className="state-card-order">#{visit.reservationOrderInYear}</span>
    </span>
  )
}
