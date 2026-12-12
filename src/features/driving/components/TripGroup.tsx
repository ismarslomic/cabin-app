import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionToggle,
  Block,
  List,
  ListItem,
} from 'framework7-react'
import { Fragment } from 'react'
import { Car, ChevronDown, Clock, Gauge, type LucideIcon } from 'lucide-react'
import type { TripLeg, TripStop } from '@/features/driving/api/vehicle-trips-api.ts'
import {
  averageComparison,
  averageDifference,
  driveTone,
  groupHeaderLine,
  legRoute,
  stopText,
  tripCountText,
} from '@/features/driving/lib/trip-model.ts'
import IconStats from '@/features/driving/components/IconStats.tsx'
import { formatDuration } from '@/shared/lib/duration.ts'
import { formatKmDecimalUnit, formatSpeedKmh } from '@/shared/lib/distance.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import { formatInstantRange } from '@/shared/lib/times.ts'
import './drive-tone.css'
import './TripGroup.css'

/** What the three groups of a visit have in common; the cabin trips lack speed, cities and stops. */
interface TripGroupData {
  tripCount: number
  distanceKm: number
  drivingMinutes: number
  averageSpeedKmh?: number
  startCity?: string | null
  endCity?: string | null
  stops?: TripStop[]
  trips: TripLeg[]
}

interface TripGroupProps {
  title: string
  group: TripGroupData
  /** Whether the group starts open. */
  opened: boolean
  /**
   * `journey` (to and from the cabin): the header has the cities with departure and arrival time
   * under the title and the driving time at the end, colored, with how far it is from the average
   * beneath it ("−11 min") when it is marked. `local` (at the cabin, no cities): the distance under the title
   * and the number of trips at the end, as on a row of the Kjøring list.
   */
  kind: 'journey' | 'local'
  /** A small icon before the title, the one the Kjøring list uses for the direction. */
  icon?: LucideIcon
  /** The average driving time of the year in this direction, for the comparison of a journey. */
  averageMinutes?: number | null
}

// One part of a visit (to the cabin, at the cabin, home): a header with the route, the times and the
// distance that opens to the numbers, the stops and every leg.
export default function TripGroup({
  title,
  group,
  opened,
  kind,
  icon: Icon,
  averageMinutes,
}: TripGroupProps) {
  const today = todayInOslo()
  // A stop is the gap between two consecutive trips: stop n is shown between trip n and n + 1.
  const stops = group.stops ?? []
  const journey = kind === 'journey'
  const subtitle = journey ? groupHeaderLine(group) : undefined
  // A journey without legs has no driving time (its 0 minutes would count as the fastest drive).
  const timed = journey && subtitle?.duration !== undefined
  const tone = timed ? driveTone(group.drivingMinutes, averageMinutes) : undefined
  const comparison = timed ? averageComparison(group.drivingMinutes, averageMinutes) : undefined
  const difference = timed ? averageDifference(group.drivingMinutes, averageMinutes) : undefined
  // The end of the header: the driving time of a journey (what the visit's drives are compared by;
  // the distance is in the summary card and in the open group), the trips of the cabin group. A
  // journey without legs has no driving time to show, so it shows the distance.
  const end = journey
    ? (subtitle?.duration ?? formatKmDecimalUnit(group.distanceKm))
    : tripCountText(group.tripCount)
  return (
    <Block strong inset className="trip-group">
      <Accordion>
        <AccordionItem opened={opened}>
          <AccordionToggle>
            <div className="trip-group-header">
              <div className="trip-group-heading">
                <strong className="trip-group-title">
                  {Icon && <Icon size={16} aria-hidden="true" />}
                  {title}
                </strong>
                {!journey && (
                  <span className="trip-group-route">{formatKmDecimalUnit(group.distanceKm)}</span>
                )}
                {subtitle && <span className="trip-group-route">{subtitle.route}</span>}
              </div>
              <span className="trip-group-end-column">
                <span className={tone ? `trip-group-end drive-${tone}` : 'trip-group-end'}>
                  {end}
                </span>
                {tone && difference && <span className="trip-group-delta">{difference}</span>}
              </span>
              <ChevronDown size={20} className="trip-group-chevron" aria-hidden="true" />
            </div>
          </AccordionToggle>
          <AccordionContent>
            <List dividersIos>
              {/* The open group adds what the header does not show: a journey has its driving time
                  there (the comparison with the average belongs right under it), the cabin group its
                  distance. */}
              {comparison && (
                <ListItem title="Mot snittet">
                  <span slot="after" className={tone ? `drive-${tone}` : undefined}>
                    {comparison}
                  </span>
                </ListItem>
              )}
              {journey ? (
                <ListItem title="Distanse" after={formatKmDecimalUnit(group.distanceKm)} />
              ) : (
                <ListItem title="Kjøretid" after={formatDuration(group.drivingMinutes)} />
              )}
              {group.averageSpeedKmh !== undefined && (
                <ListItem title="Snittfart" after={formatSpeedKmh(group.averageSpeedKmh)} />
              )}
            </List>
            <div className="trip-group-legs-label">{tripCountText(group.tripCount)}</div>
            {/* Framework7's timeline is plain CSS (`.timeline`, `.timeline-item`): framework7-react
                has no component for it. The divider is the dot with the line to the next trip; a
                trip's dot holds a car icon. */}
            <div className="timeline trip-group-legs">
              {group.trips.map((leg, index) => (
                <Fragment key={leg.id}>
                  <div className="timeline-item">
                    <div className="timeline-item-divider">
                      <Car size={14} aria-hidden="true" />
                    </div>
                    <div className="timeline-item-content trip-leg">
                      <div className="trip-leg-main">
                        <div className="timeline-item-title">
                          {formatInstantRange(leg.startTime, leg.endTime, today)}
                        </div>
                        <div className="timeline-item-subtitle">
                          {legRoute(leg.startCity, leg.endCity)}
                        </div>
                        <div className="timeline-item-time">
                          <IconStats
                            stats={[
                              {
                                icon: Clock,
                                label: 'Kjøretid',
                                text: formatDuration(leg.drivingMinutes),
                              },
                              {
                                icon: Gauge,
                                label: 'Snittfart',
                                text: formatSpeedKmh(leg.averageSpeedKmh),
                              },
                            ]}
                          />
                        </div>
                      </div>
                      <span className="trip-leg-distance">
                        {formatKmDecimalUnit(leg.distanceKm)}
                      </span>
                    </div>
                  </div>
                  {stops[index] && index < group.trips.length - 1 && (
                    <div className="timeline-item trip-stop">
                      <div className="timeline-item-divider" />
                      <div className="timeline-item-content">{stopText(stops[index])}</div>
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Block>
  )
}
