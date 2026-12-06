import { Link, Navbar, NavRight } from 'framework7-react'
import { Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useMonthReservations } from '@/features/calendar/api/useMonthReservations.ts'
import type { MonthCalendarHandle } from '@/features/calendar/components/MonthCalendar.tsx'
import MonthView from '@/features/calendar/components/MonthView.tsx'
import type { CardsState } from '@/features/calendar/components/ReservationsStatus.tsx'
import { cardsOf, stays as staysOf } from '@/features/calendar/lib/month-model.ts'
import {
  EditReservationPopup,
  NewReservationPopup,
  useCanReserve,
  useEditReservation,
  type ReservationList,
} from '@/features/reservations/index.ts'
import { isSameMonth, monthWindow, todayInOslo } from '@/shared/lib/dates.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import Placeholder from '@/shared/ui/Placeholder.tsx'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'
import './CalendarPage.css'

const VIEWS = ['Måned', 'Liste', 'År'] as const

// The Kalender tab. It owns what the navbar and the view share: the view, the month on show, the
// month's data, the calendar (for "I dag") and the popups.
export default function CalendarPage() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Måned')
  const [month, setMonth] = useState(() => monthWindow(todayInOslo()).from)
  const { state, reload } = useMonthReservations(month)
  const calendar = useRef<MonthCalendarHandle>(null)
  const { editReservation, editorProps } = useEditReservation()
  const canReserve = useCanReserve()
  const [reserving, setReserving] = useState(false)

  // The grid keeps the stays of the last answer while another month loads, so it does not flash
  // empty during a swipe; it is redrawn when the answer arrives. A failed answer replaces them:
  // the error is shown instead of stays that may be out of date.
  const [shown, setShown] = useState<ReservationList>()
  if (state.status === 'ready' && state.groups !== shown) setShown(state.groups)
  else if (state.status === 'error' && shown) setShown(undefined)
  const stays = useMemo(() => (shown ? staysOf(shown) : []), [shown])

  const list = useMemo<CardsState>(
    () =>
      state.status === 'ready'
        ? { status: 'ready', cards: cardsOf(state.groups) }
        : { status: state.status },
    [state],
  )

  return (
    <AppPage name="calendar" onRefresh={reload}>
      <Navbar transparent>
        {/* An empty NavRight would draw an empty glass bubble. */}
        {canReserve && (
          <NavRight>
            <Link
              iconOnly
              aria-label="Ny reservasjon"
              className="calendar-add-link"
              onClick={() => {
                setReserving(true)
              }}
            >
              <Plus size={22} />
            </Link>
          </NavRight>
        )}
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />
      </Navbar>
      {view === 'Måned' ? (
        <MonthView
          month={month}
          stays={stays}
          list={list}
          awayFromToday={!isSameMonth(month, todayInOslo())}
          onToday={() => {
            calendar.current?.goToToday()
          }}
          calendarRef={calendar}
          onMonthChange={setMonth}
          onEdit={editReservation}
          onRetry={() => {
            void reload()
          }}
        />
      ) : (
        <Placeholder title={view} />
      )}
      <NewReservationPopup
        opened={reserving}
        onCreated={() => {
          void reload()
        }}
        onClose={() => {
          setReserving(false)
        }}
      />
      <EditReservationPopup
        {...editorProps}
        onChanged={() => {
          void reload()
        }}
      />
    </AppPage>
  )
}
