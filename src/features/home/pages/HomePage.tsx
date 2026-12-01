import { Block, BlockTitle, Button, Navbar, NavTitle } from 'framework7-react'
import { useState } from 'react'
import { useHomeStats } from '@/features/home/api/useHomeStats.ts'
import EmptyReservations from '@/features/home/components/EmptyReservations.tsx'
import HomeHero from '@/features/home/components/HomeHero.tsx'
import HomeSkeleton from '@/features/home/components/HomeSkeleton.tsx'
import HomeLogo from '@/features/home/components/HomeLogo.tsx'
import ReservationCard from '@/features/home/components/ReservationCard.tsx'
import ReserveButton from '@/features/home/components/ReserveButton.tsx'
import YearStats from '@/features/home/components/YearStats.tsx'
import { pickHero } from '@/features/home/components/heroes.ts'
import { ProfileNavRight } from '@/features/profile/index.ts'
import {
  currentStatusText,
  EditReservationPopup,
  NewReservationPopup,
  nextStatusText,
  useCanEditReservation,
} from '@/features/reservations/index.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import './HomePage.css'

export default function HomePage() {
  // A random photo per app launch; pulling down to refresh picks another one.
  const [hero, setHero] = useState(() => pickHero())
  const { state, reload } = useHomeStats()
  const [reserving, setReserving] = useState(false)
  const openReservation = () => {
    setReserving(true)
  }
  // The id stays while the popup closes, so its content does not change during the slide away.
  const [editingId, setEditingId] = useState<string>()
  const [editing, setEditing] = useState(false)
  const canEdit = useCanEditReservation()
  const editReservation = canEdit
    ? (reservationId: string) => {
        setEditingId(reservationId)
        setEditing(true)
      }
    : undefined

  return (
    <AppPage
      name="home"
      onRefresh={async () => {
        setHero((current) => pickHero(Math.random, current))
        await reload()
      }}
    >
      <Navbar large transparent>
        {/* The small title shows when the page is scrolled; the large one is the logo. */}
        <NavTitle>Slomic smarthytte</NavTitle>
        <div slot="title-large">
          <HomeLogo />
        </div>
        <ProfileNavRight />
      </Navbar>
      <HomeHero hero={hero} />
      {state.status === 'loading' && <HomeSkeleton />}
      {state.status === 'error' && (
        <div role="alert">
          <Block className="text-align-center">
            <p>Kunne ikke hente besøkene.</p>
            <Button
              onClick={() => {
                void reload()
              }}
            >
              Prøv igjen
            </Button>
          </Block>
        </div>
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
        onCreated={() => {
          // The new reservation can be the next visit: fetch the stats again.
          void reload()
        }}
        onClose={() => {
          setReserving(false)
        }}
      />
      <EditReservationPopup
        opened={editing}
        // Never read while closed: the editor is mounted only while it is open.
        reservationId={editingId ?? ''}
        onChanged={() => {
          // Saved, deleted or gone: the current and next visit may be different now.
          void reload()
        }}
        onClose={() => {
          setEditing(false)
        }}
      />
    </AppPage>
  )
}
