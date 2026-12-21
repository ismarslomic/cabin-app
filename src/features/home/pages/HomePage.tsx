import { BlockTitle, Navbar, NavRight, NavTitle } from 'framework7-react'
import { useState } from 'react'
import { useHomeStats } from '@/features/home/api/useHomeStats.ts'
import EmptyReservations from '@/features/home/components/EmptyReservations.tsx'
import HomeHero from '@/features/home/components/HomeHero.tsx'
import HomeSkeleton from '@/features/home/components/HomeSkeleton.tsx'
import HomeLogo from '@/features/home/components/HomeLogo.tsx'
import ReserveButton from '@/features/home/components/ReserveButton.tsx'
import YearStats from '@/features/home/components/YearStats.tsx'
import { pickHero } from '@/features/home/components/heroes.ts'
import { NotificationBell, useUnreadBadge } from '@/features/notifications/index.ts'
import { ProfileNavLink } from '@/features/profile/index.ts'
import {
  currentStatusText,
  EditReservationPopup,
  NewReservationPopup,
  nextStatusText,
  ReservationCard,
  useEditReservation,
} from '@/features/reservations/index.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import './HomePage.css'

export default function HomePage() {
  // A random photo per app launch; pulling down to refresh picks another one.
  const [hero, setHero] = useState(() => pickHero())
  const { state, reload } = useHomeStats()
  const { reload: reloadBadge } = useUnreadBadge()
  const [reserving, setReserving] = useState(false)
  const openReservation = () => {
    setReserving(true)
  }
  const { editReservation, editorProps } = useEditReservation()

  return (
    <AppPage
      name="home"
      onRefresh={async () => {
        setHero((current) => pickHero(Math.random, current))
        await Promise.all([reload(), reloadBadge()])
      }}
    >
      <Navbar large transparent>
        {/* The small title shows when the page is scrolled; the large one is the logo. */}
        <NavTitle>Slomic smarthytte</NavTitle>
        <div slot="title-large">
          <HomeLogo />
        </div>
        <NavRight>
          <NotificationBell />
          <ProfileNavLink />
        </NavRight>
      </Navbar>
      <HomeHero hero={hero} />
      {state.status === 'loading' && <HomeSkeleton />}
      {state.status === 'error' && (
        <ErrorState
          message="Kunne ikke hente besøkene."
          onRetry={() => {
            void reload()
          }}
        />
      )}
      {state.status === 'ready' && (
        <>
          {state.live.currentReservation && (
            <ReservationCard
              reservationId={state.live.currentReservation.reservationId}
              onEdit={editReservation}
              title="Gjeldende besøk"
              kind="current"
              startDate={state.live.currentReservation.startDate}
              endDate={state.live.currentReservation.endDate}
              guests={state.live.currentReservation.guests}
              statusText={currentStatusText(state.live.currentReservation.remainingNights)}
              order={state.live.currentReservation.reservationOrderInYear}
            />
          )}
          {state.live.nextReservation && (
            <ReservationCard
              reservationId={state.live.nextReservation.reservationId}
              onEdit={editReservation}
              title="Neste besøk"
              kind="next"
              startDate={state.live.nextReservation.startDate}
              endDate={state.live.nextReservation.endDate}
              guests={state.live.nextReservation.guests}
              statusText={nextStatusText(state.live.nextReservation.daysUntil)}
              order={state.live.nextReservation.reservationOrderInYear}
            />
          )}
          {!state.live.currentReservation && !state.live.nextReservation && (
            <EmptyReservations onReserve={openReservation} />
          )}
          {(state.live.currentReservation || state.live.nextReservation) && (
            <ReserveButton
              hasCurrent={!!state.live.currentReservation}
              hasNext={!!state.live.nextReservation}
              onReserve={openReservation}
            />
          )}
          <div className="home-year">
            <BlockTitle>Dette året</BlockTitle>
            <YearStats stats={state.year} />
          </div>
        </>
      )}
      <NewReservationPopup
        opened={reserving}
        onClose={() => {
          setReserving(false)
        }}
      />
      <EditReservationPopup {...editorProps} />
    </AppPage>
  )
}
