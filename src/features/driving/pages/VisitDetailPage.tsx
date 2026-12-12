import { List, ListItem } from 'framework7-react'
import { Clock, Gauge, LogIn, LogOut, Route } from 'lucide-react'
import { useVehicleTrips } from '@/features/driving/api/useVehicleTrips.ts'
import DrivingSkeleton from '@/features/driving/components/DrivingSkeleton.tsx'
import IconStats from '@/features/driving/components/IconStats.tsx'
import VisitHeading from '@/features/driving/components/VisitHeading.tsx'
import TripGroup from '@/features/driving/components/TripGroup.tsx'
import TripsError from '@/features/driving/components/TripsError.tsx'
import VisitNotFound from '@/features/driving/components/VisitNotFound.tsx'
import { tripCountText, visitState } from '@/features/driving/lib/trip-model.ts'
import { CheckInOutSection } from '@/features/reservations/index.ts'
import { formatDateRange, todayInOslo } from '@/shared/lib/dates.ts'
import { formatKmDecimalUnit, formatSpeedKmh } from '@/shared/lib/distance.ts'
import { formatDuration } from '@/shared/lib/duration.ts'
import { instantToOslo } from '@/shared/lib/times.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import ModalNavbar from '@/shared/ui/ModalNavbar.tsx'
import '@/features/driving/components/visit-summary.css'

// The page of a visit that does not exist: a year that is not four digits (only a hand-made route
// has one) is answered here, without asking the API.
function NotFound() {
  return (
    <AppPage name="driving-visit">
      <ModalNavbar title="Kjøring under besøket" leading="back" closeLabel="Tilbake" />
      <VisitNotFound />
    </AppPage>
  )
}

function VisitDetail({ year, id }: { year: number; id: string }) {
  const { state, reload } = useVehicleTrips(year)
  const visit =
    state.status === 'ready' ? state.trips.visits.find((item) => item.id === id) : undefined
  // `visit` is only found in a ready answer, so the summary is there whenever a visit is shown.
  const summary = state.status === 'ready' ? state.trips.summary : undefined
  const today = todayInOslo()

  return (
    <AppPage name="driving-visit" onRefresh={reload}>
      <ModalNavbar title="Kjøring under besøket" leading="back" closeLabel="Tilbake" />
      {state.status === 'loading' && <DrivingSkeleton />}
      {state.status === 'error' && <TripsError onRetry={reload} />}
      {state.status === 'ready' && !visit && <VisitNotFound />}
      {visit && (
        <>
          <List strong inset mediaList className={visitState(visit.status).className}>
            <ListItem
              title={formatDateRange(
                instantToOslo(visit.startTime).date,
                instantToOslo(visit.endTime).date,
                today,
              )}
            >
              <VisitHeading slot="header" visit={visit} />
              <span slot="after" className="visit-trip-count">
                {tripCountText(visit.totals.tripCount)}
              </span>
              <span slot="text">
                <IconStats
                  stats={[
                    {
                      icon: Route,
                      label: 'Avstand',
                      text: formatKmDecimalUnit(visit.totals.distanceKm),
                    },
                    {
                      icon: Clock,
                      label: 'Kjøretid',
                      text: formatDuration(visit.totals.drivingMinutes),
                    },
                    {
                      icon: Gauge,
                      label: 'Snittfart',
                      text: formatSpeedKmh(visit.totals.averageSpeedKmh),
                    },
                  ]}
                />
              </span>
            </ListItem>
          </List>
          <CheckInOutSection checkIn={visit.checkIn} checkOut={visit.checkOut} today={today} />
          {visit.toCabin && (
            <TripGroup
              title="Til hytta"
              icon={LogIn}
              group={visit.toCabin}
              opened={false}
              kind="journey"
              averageMinutes={summary?.avgToCabinMinutes}
            />
          )}
          {visit.atCabin && (
            <TripGroup title="På hytta" group={visit.atCabin} opened={false} kind="local" />
          )}
          {visit.fromCabin && (
            <TripGroup
              title="Hjem fra hytta"
              icon={LogOut}
              group={visit.fromCabin}
              opened={false}
              kind="journey"
              averageMinutes={summary?.avgFromCabinMinutes}
            />
          )}
        </>
      )}
    </AppPage>
  )
}

// A visit's trips, from `/kjoring/:year/:id/`. The visit comes from the year's answer (the API has
// no endpoint per visit), so it is missing when the reservation was changed or removed meanwhile.
export default function VisitDetailPage({
  f7route,
}: {
  f7route: { params: Record<string, string> }
}) {
  const id = f7route.params.id
  // Four digits only: anything else is a hand-made route, and the API would answer 400.
  return /^\d{4}$/.test(f7route.params.year) ? (
    <VisitDetail year={Number(f7route.params.year)} id={id} />
  ) : (
    <NotFound />
  )
}
