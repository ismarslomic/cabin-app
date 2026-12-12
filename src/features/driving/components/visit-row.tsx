import { List, ListItem } from 'framework7-react'
import { LogIn, LogOut, Route, type LucideIcon } from 'lucide-react'
import type { TripVisit } from '@/features/driving/api/vehicle-trips-api.ts'
import IconStats from '@/features/driving/components/IconStats.tsx'
import {
  tripCountText,
  visitRowStats,
  type DriveAverages,
  type RowStatKind,
} from '@/features/driving/lib/trip-model.ts'
import { formatKmDecimalUnit } from '@/shared/lib/distance.ts'
import { formatDateRange, todayInOslo } from '@/shared/lib/dates.ts'
import { instantToOslo } from '@/shared/lib/times.ts'
import '@/shared/ui/state-card.css'
import './visit-row.css'

// The card title and status color per state, as on a reservation card in the Kalender tab.
const STATUS: Record<TripVisit['status'], { label: string; className: string }> = {
  ONGOING: { label: 'Gjeldende besøk', className: 'state-card-current' },
  UPCOMING: { label: 'Neste besøk', className: 'state-card-next' },
  COMPLETED: { label: 'Tidligere besøk', className: 'state-card-past' },
}

const STAT_ICON: Record<RowStatKind, { icon: LucideIcon; label: string }> = {
  toCabin: { icon: LogIn, label: 'Kjøretid til hytta' },
  fromCabin: { icon: LogOut, label: 'Kjøretid hjem fra hytta' },
}

// A visit in the Kjøring tab, one card (a `List` with one row, as on a reservation card): the state
// and the number of the visit, the dates, the driving time to and from the cabin, and on the right
// the number of trips with the distance. A drive clearly shorter or longer than the average of the
// year (`averages`) is colored. A tap opens the visit's trips. A function, not a
// component: Framework7's `List` wants `ListItem` elements as direct children, or it does not draw
// the list.
export function renderVisitRow(visit: TripVisit, year: number, averages: DriveAverages) {
  const status = STATUS[visit.status]
  // The dates come from the instants, in Oslo time: `startDate` is the UTC date.
  const start = instantToOslo(visit.startTime).date
  const end = instantToOslo(visit.endTime).date
  return (
    <List key={visit.id} strong inset mediaList className={`state-card ${status.className}`}>
      <ListItem link={`/kjoring/${year}/${encodeURIComponent(visit.id)}/`}>
        <span slot="header" className="state-card-heading">
          <span className="state-card-dot" aria-hidden="true" />
          {status.label}
          <span className="state-card-order">#{visit.reservationOrderInYear}</span>
        </span>
        <span slot="title">{formatDateRange(start, end, todayInOslo())}</span>
        <span slot="after" className="visit-summary">
          <span className="visit-trip-count">{tripCountText(visit.totals.tripCount)}</span>
          <IconStats
            stats={[
              { icon: Route, label: 'Avstand', text: formatKmDecimalUnit(visit.totals.distanceKm) },
            ]}
          />
        </span>
        <span slot="text">
          <IconStats
            stats={visitRowStats(visit, averages).map(({ kind, ...stat }) => ({
              ...STAT_ICON[kind],
              ...stat,
            }))}
          />
        </span>
      </ListItem>
    </List>
  )
}
