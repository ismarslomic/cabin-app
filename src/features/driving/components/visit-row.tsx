import { List, ListItem } from 'framework7-react'
import { CalendarClock, LogIn, LogOut, Radio, Route, type LucideIcon } from 'lucide-react'
import type { TripVisit } from '@/features/driving/api/vehicle-trips-api.ts'
import IconStats from '@/features/driving/components/IconStats.tsx'
import {
  tripCountText,
  visitRowStats,
  type RowStatKind,
} from '@/features/driving/lib/trip-model.ts'
import { formatDateRange, todayInOslo } from '@/shared/lib/dates.ts'
import { instantToOslo } from '@/shared/lib/times.ts'
import './visit-row.css'

// An upcoming or ongoing visit gets an icon in the same colors as a reservation card; a completed
// visit, which is nearly every row, gets none.
const STATUS: Partial<
  Record<TripVisit['status'], { icon: LucideIcon; className: string; label: string }>
> = {
  ONGOING: { icon: Radio, className: 'visit-status-current', label: 'Pågår' },
  UPCOMING: { icon: CalendarClock, className: 'visit-status-upcoming', label: 'Kommende' },
}

const STAT_ICON: Record<RowStatKind, { icon: LucideIcon; label: string }> = {
  distance: { icon: Route, label: 'Avstand' },
  toCabin: { icon: LogIn, label: 'Kjøretid til hytta' },
  fromCabin: { icon: LogOut, label: 'Kjøretid hjem fra hytta' },
}

// A visit in the Kjøring tab, one card (a `List` with one row, as on a reservation card): the
// dates, the distance and the driving time to and from the cabin, and the number of trips. A tap
// opens the visit's trips. A function, not a component: Framework7's `List` wants `ListItem`
// elements as direct children, or it does not draw the list.
export function renderVisitRow(visit: TripVisit, year: number) {
  const status = STATUS[visit.status]
  // The dates come from the instants, in Oslo time: `startDate` is the UTC date.
  const start = instantToOslo(visit.startTime).date
  const end = instantToOslo(visit.endTime).date
  return (
    <List key={visit.id} strong inset mediaList className="visit-card">
      <ListItem
        link={`/kjoring/${year}/${encodeURIComponent(visit.id)}/`}
        title={formatDateRange(start, end, todayInOslo())}
        after={tripCountText(visit.totals.tripCount)}
      >
        {status && (
          <span slot="media" className={`visit-status ${status.className}`}>
            <status.icon size={24} aria-label={status.label} role="img" />
          </span>
        )}
        <span slot="text">
          <IconStats
            stats={visitRowStats(visit).map(({ kind, text }) => ({ ...STAT_ICON[kind], text }))}
          />
        </span>
      </ListItem>
    </List>
  )
}
