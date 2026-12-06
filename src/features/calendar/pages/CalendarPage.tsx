import { Link, Navbar, NavRight } from 'framework7-react'
import { Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useMonthReservations } from '@/features/calendar/api/useMonthReservations.ts'
import { useReservationGroups } from '@/features/calendar/api/useReservationGroups.ts'
import type { MonthCalendarHandle } from '@/features/calendar/components/MonthCalendar.tsx'
import ListView, { type ListState } from '@/features/calendar/components/ListView.tsx'
import MonthView from '@/features/calendar/components/MonthView.tsx'
import type { CardsState } from '@/features/calendar/components/ReservationsStatus.tsx'
import { listSectionsOf } from '@/features/calendar/lib/list-model.ts'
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
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'
import './CalendarPage.css'

const VIEWS = ['Måned', 'Liste'] as const

// The Kalender tab. It owns what the navbar and the views share: the view, the month on show, the
// data of the shown view, the calendar (for "I dag") and the popups. Each view loads its data only
// while it is shown; the other view's data is dropped and fetched again on return.
export default function CalendarPage() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Måned')
  const [month, setMonth] = useState(() => monthWindow(todayInOslo()).from)
  const monthShown = view === 'Måned'
  const { state, reload: reloadMonth } = useMonthReservations(month, monthShown)
  const { state: listState, reload: reloadList } = useReservationGroups(undefined, !monthShown)
  const reload = monthShown ? reloadMonth : reloadList
  const calendar = useRef<MonthCalendarHandle>(null)
  const { editReservation, editorProps } = useEditReservation()
  const canReserve = useCanReserve()
  const [reserving, setReserving] = useState(false)

  // The grid keeps the stays of the last answer while another month loads, so it does not flash
  // empty during a swipe; it is redrawn when the answer arrives. A failed answer replaces them:
  // the error is shown instead of stays that may be out of date.
  const [shown, setShown] = useState<ReservationList>()
  // They are also cleared while the month view is not shown, so a return does not flash stays from
  // before a change made in the list.
  if (state.status === 'ready' && state.groups !== shown) setShown(state.groups)
  else if ((state.status === 'error' || !monthShown) && shown) setShown(undefined)
  const stays = useMemo(() => (shown ? staysOf(shown) : []), [shown])

  const monthCards = useMemo<CardsState>(
    () =>
      state.status === 'ready'
        ? { status: 'ready', cards: cardsOf(state.groups) }
        : { status: state.status },
    [state],
  )

  const list = useMemo<ListState>(
    () =>
      listState.status === 'ready'
        ? { status: 'ready', sections: listSectionsOf(listState.groups) }
        : { status: listState.status },
    [listState],
  )

  const changeView = (next: (typeof VIEWS)[number]) => {
    // The grid starts at today's month whenever it is created, so the month follows it.
    if (next === 'Måned' && !monthShown) setMonth(monthWindow(todayInOslo()).from)
    setView(next)
  }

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
        <ViewSwitcher options={VIEWS} value={view} onChange={changeView} />
      </Navbar>
      {view === 'Måned' ? (
        <MonthView
          month={month}
          stays={stays}
          list={monthCards}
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
        <ListView
          state={list}
          onEdit={editReservation}
          onRetry={() => {
            void reload()
          }}
        />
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
