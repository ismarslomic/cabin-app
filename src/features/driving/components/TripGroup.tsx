import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionToggle,
  Block,
  List,
  ListItem,
} from 'framework7-react'
import { ChevronDown, Clock, Gauge } from 'lucide-react'
import type { TripLeg } from '@/features/driving/api/vehicle-trips-api.ts'
import {
  averageComparison,
  groupHeaderLine,
  legRoute,
  placeName,
  tripCountText,
} from '@/features/driving/lib/trip-model.ts'
import IconStats from '@/features/driving/components/IconStats.tsx'
import { formatDuration } from '@/shared/lib/duration.ts'
import { formatKmDecimalUnit, formatSpeedKmh } from '@/shared/lib/distance.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import { formatInstantRange } from '@/shared/lib/times.ts'
import './TripGroup.css'

/** What the three groups of a visit have in common; the cabin trips lack speed, cities and stops. */
interface TripGroupData {
  tripCount: number
  distanceKm: number
  drivingMinutes: number
  averageSpeedKmh?: number
  startCity?: string | null
  endCity?: string | null
  stops?: { city?: string | null; minutes: number }[]
  trips: TripLeg[]
}

interface TripGroupProps {
  title: string
  group: TripGroupData
  /** Whether the group starts open. */
  opened: boolean
  /**
   * `journey` (to and from the cabin): the header has the cities with departure and arrival time
   * and the driving time under the title, and the distance at the end. `local` (at the cabin, no
   * cities): the distance under the title and the number of trips at the end, as on a row of the
   * Kjøring list.
   */
  kind: 'journey' | 'local'
  /** The average driving time of the year in this direction, for the comparison of a journey. */
  averageMinutes?: number | null
}

// One part of a visit (to the cabin, at the cabin, home): a header with the route, the times and the
// distance that opens to the numbers, the stops and every leg.
export default function TripGroup({ title, group, opened, kind, averageMinutes }: TripGroupProps) {
  const today = todayInOslo()
  const journey = kind === 'journey'
  const subtitle = journey ? groupHeaderLine(group) : undefined
  const comparison = journey ? averageComparison(group.drivingMinutes, averageMinutes) : undefined
  return (
    <Block strong inset className="trip-group">
      <Accordion>
        <AccordionItem opened={opened}>
          <AccordionToggle>
            <div className="trip-group-header">
              <div className="trip-group-heading">
                <strong>{title}</strong>
                {!journey && (
                  <span className="trip-group-route">{formatKmDecimalUnit(group.distanceKm)}</span>
                )}
                {subtitle && (
                  <span className="trip-group-route">
                    {subtitle.route}
                    {subtitle.duration && (
                      <>
                        {' '}
                        <span className="trip-group-duration">({subtitle.duration})</span>
                      </>
                    )}
                  </span>
                )}
              </div>
              <span className="trip-group-end">
                {journey ? formatKmDecimalUnit(group.distanceKm) : tripCountText(group.tripCount)}
              </span>
              <ChevronDown size={20} className="trip-group-chevron" aria-hidden="true" />
            </div>
          </AccordionToggle>
          <AccordionContent>
            <List dividersIos>
              <ListItem title="Distanse" after={formatKmDecimalUnit(group.distanceKm)} />
              <ListItem title="Kjøretid" after={formatDuration(group.drivingMinutes)} />
              {comparison && <ListItem title="Mot snittet" after={comparison} />}
              {group.averageSpeedKmh !== undefined && (
                <ListItem title="Snittfart" after={formatSpeedKmh(group.averageSpeedKmh)} />
              )}
              <ListItem title="Turer" after={tripCountText(group.tripCount)} />
              {group.stops?.map((stop, index) => (
                <ListItem
                  key={index}
                  title="Stopp"
                  after={`${placeName(stop.city)}, ${formatDuration(stop.minutes)}`}
                />
              ))}
            </List>
            <List mediaList dividersIos className="trip-group-legs">
              {group.trips.map((leg) => (
                <ListItem
                  key={leg.id}
                  title={formatInstantRange(leg.startTime, leg.endTime, today)}
                  text={legRoute(leg.startCity, leg.endCity)}
                  after={formatKmDecimalUnit(leg.distanceKm)}
                >
                  <span slot="footer">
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
                  </span>
                </ListItem>
              ))}
            </List>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Block>
  )
}
