import '@/features/reservations/components/CheckInOutSection.css'
import { BlockTitle, List, ListItem } from 'framework7-react'
import { CalendarDays, Car, Radio, type LucideIcon } from 'lucide-react'
import { checkSourceText } from '@/features/reservations/lib/reservation-info.ts'
import { formatDate } from '@/shared/lib/dates.ts'
import { instantToOslo } from '@/shared/lib/times.ts'

interface CheckEvent {
  time: string
  /** Any string: the backend may add a source this app does not know yet. */
  sourceName: string
}

interface CheckInOutSectionProps {
  checkIn?: CheckEvent | null
  checkOut?: CheckEvent | null
  /** Today in Oslo; the year is left out of a date in the current year. */
  today: string
}

// Indexed by any string: a source the app does not know yet (the backend may add one) has no icon,
// and must not break the page.
const SOURCE_ICONS: Partial<Record<string, LucideIcon>> = {
  CHECK_IN_SENSOR: Radio,
  VEHICLE_TRIP: Car,
  CALENDAR_EVENT: CalendarDays,
}

// One registered event: the label, and on the right the Oslo day and time with what registered it
// under them.
function renderEvent(title: string, event: CheckEvent, today: string) {
  const { date, time } = instantToOslo(event.time)
  const SourceIcon = SOURCE_ICONS[event.sourceName]
  const sourceText = checkSourceText(event.sourceName)
  return (
    <ListItem title={title}>
      <span slot="after" className="check-event">
        <span>
          {formatDate(date, today)} {time}
        </span>
        {sourceText && (
          <span className="check-event-source">
            {SourceIcon && <SourceIcon size={16} aria-hidden="true" />}
            {sourceText}
          </span>
        )}
      </span>
    </ListItem>
  )
}

// When the guests checked in and out of the cabin, as registered (read-only). Only the events that
// exist are shown, and nothing at all when neither does. This is a function-style render of rows,
// not a wrapper component: Framework7's `List` wants `ListItem` elements as direct children.
export default function CheckInOutSection({ checkIn, checkOut, today }: CheckInOutSectionProps) {
  if (!checkIn && !checkOut) return null
  return (
    <>
      <BlockTitle>Innsjekk og utsjekk</BlockTitle>
      <List strong inset dividersIos>
        {checkIn && renderEvent('Innsjekk', checkIn, today)}
        {checkOut && renderEvent('Utsjekk', checkOut, today)}
      </List>
    </>
  )
}
