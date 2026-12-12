import { Block } from 'framework7-react'
import { Car, Clock, LogIn, LogOut, Route, Users } from 'lucide-react'
import { useState } from 'react'
import { useVehicleTrips } from '@/features/driving/api/useVehicleTrips.ts'
import DrivingSkeleton from '@/features/driving/components/DrivingSkeleton.tsx'
import TripsError from '@/features/driving/components/TripsError.tsx'
import { renderVisitRow } from '@/features/driving/components/visit-row.tsx'
import { currentYearInOslo } from '@/shared/lib/dates.ts'
import { formatKm } from '@/shared/lib/distance.ts'
import { formatDuration } from '@/shared/lib/duration.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import StatGrid from '@/shared/ui/StatGrid.tsx'
import YearStepper from '@/shared/ui/YearStepper.tsx'
import './DrivingPage.css'

// The average driving time of a year to or from the cabin; a dash when no visit of the year has
// such a trip.
const NO_AVERAGE = '–'
function averageMinutes(minutes: number | null | undefined): string {
  return minutes == null ? NO_AVERAGE : formatDuration(minutes)
}

// The Kjøring tab: the vehicle trips of a year, as totals and one row per visit that has trips.
export default function DrivingPage() {
  const currentYear = currentYearInOslo()
  const [year, setYear] = useState(currentYear)
  const { state, reload } = useVehicleTrips(year)

  return (
    <AppPage name="driving" onRefresh={reload}>
      <YearStepper year={year} maxYear={currentYear} onChange={setYear} />
      {state.status === 'loading' && <DrivingSkeleton />}
      {state.status === 'error' && <TripsError onRetry={reload} />}
      {state.status === 'ready' && (
        <>
          <StatGrid
            columns={3}
            stats={[
              { icon: Users, value: String(state.trips.summary.visitCount), label: 'Besøk' },
              { icon: Car, value: String(state.trips.summary.tripCount), label: 'Bilturer' },
              {
                icon: Route,
                value: formatKm(state.trips.summary.distanceKm),
                label: 'Kjørte km',
              },
              {
                icon: Clock,
                value: formatDuration(state.trips.summary.drivingMinutes),
                label: 'Kjøretid',
              },
              {
                icon: LogIn,
                value: averageMinutes(state.trips.summary.avgToCabinMinutes),
                label: 'Snitt til hytta',
              },
              {
                icon: LogOut,
                value: averageMinutes(state.trips.summary.avgFromCabinMinutes),
                label: 'Snitt hjem',
              },
            ]}
          />
          {state.trips.visits.length === 0 ? (
            <Block className="text-align-center">
              <p>Ingen kjøring i {year}</p>
            </Block>
          ) : (
            state.trips.visits.map((visit) =>
              renderVisitRow(visit, year, {
                toCabin: state.trips.summary.avgToCabinMinutes,
                fromCabin: state.trips.summary.avgFromCabinMinutes,
              }),
            )
          )}
        </>
      )}
    </AppPage>
  )
}
