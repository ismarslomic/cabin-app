import { f7 } from 'framework7-react'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { rangesClasses, type Stay } from '@/features/calendar/lib/month-model.ts'
import { fromIsoDate, monthWindow, toIsoDate, todayInOslo } from '@/shared/lib/dates.ts'
import './MonthCalendar.css'

type F7Calendar = ReturnType<typeof f7.calendar.create>

export interface MonthCalendarHandle {
  /** Slides back to the current month. */
  goToToday: () => void
}

interface MonthCalendarProps {
  /** The stays drawn as pills; give a new array only when the data changes. */
  stays: Stay[]
  /** The month now shown, as its first day (`yyyy-MM-01`). Not called for the month already shown. */
  onMonthChange: (month: string) => void
  /** A tapped day, `yyyy-MM-dd`. */
  onDayTap: (day: string) => void
  ref?: Ref<MonthCalendarHandle>
}

// Framework7 React has no component for the inline calendar, so this wraps the f7.calendar API: the
// month grid, its month and year selectors and the swipe between months are all Framework7's.
export default function MonthCalendar({ stays, onMonthChange, onDayTap, ref }: MonthCalendarProps) {
  const container = useRef<HTMLDivElement>(null)
  const calendar = useRef<F7Calendar>(undefined)
  const shownMonth = useRef<string>(undefined)
  // The calendar is created once; what it calls and draws is read from here when it happens.
  const latest = useRef({ onMonthChange, onDayTap, stays })
  const drawn = useRef<Stay[]>(undefined)
  // New stays that arrived while a month change was animating: drawn when it ends.
  const redrawAfterChange = useRef(false)

  useEffect(() => {
    latest.current = { onMonthChange, onDayTap, stays }
  })

  useEffect(() => {
    const element = container.current
    if (!element) return
    // Destroying a calendar leaves its markup behind: without this, StrictMode's second mount
    // would show the grid twice.
    element.innerHTML = ''
    drawn.current = latest.current.stays
    const created = f7.calendar.create({
      // A container makes the calendar inline.
      containerEl: element,
      locale: 'nb-NO',
      firstDay: 1,
      rangesClasses: rangesClasses(drawn.current),
      on: {
        // Framework7 counts months from 0.
        dayClick: (_calendar, _day, year, month, day) => {
          latest.current.onDayTap(toIsoDate(new Date(year, month, day)))
        },
        monthYearChangeEnd: (changed, year, month) => {
          if (redrawAfterChange.current) {
            redrawAfterChange.current = false
            changed.update()
          }
          const first = toIsoDate(new Date(year, month, 1))
          if (first === shownMonth.current) return
          shownMonth.current = first
          latest.current.onMonthChange(first)
        },
      },
    })
    // A tap makes Framework7 select the day, and `updateValue` first strips the pill classes from the
    // day selected before (they are the same `calendar-day-selected-*` classes), so tapping several
    // days of a stay erased its pill. This calendar only reports taps and never holds a selection. `updateValue` is a
    // Framework7 internal its types leave out (Framework7 9.4): check it again when Framework7 is upgraded.
    ;(created as unknown as { updateValue: () => void }).updateValue = () => {}
    calendar.current = created
    shownMonth.current = toIsoDate(new Date(created.currentYear, created.currentMonth, 1))
    // Framework7 opens on the device's date; the app's today is the Oslo date, which can be in
    // another month near midnight. Jump (no animation, no report: the parent starts there too).
    const todayMonth = monthWindow(todayInOslo()).from
    if (todayMonth !== shownMonth.current) {
      shownMonth.current = todayMonth
      const today = fromIsoDate(todayMonth)
      created.setYearMonth(today.getFullYear(), today.getMonth(), 0)
    }
    return () => {
      created.destroy()
      calendar.current = undefined
      element.innerHTML = ''
    }
  }, [])

  // New data: redraw the pills, only when data arrives. `update()` cuts a running month animation
  // short, and Framework7 then never reports the end of that change (it stays "animating" and
  // later changes are not reported either), so during an animation the redraw waits for its end.
  useEffect(() => {
    const created = calendar.current
    if (!created || drawn.current === stays) return
    drawn.current = stays
    created.params.rangesClasses = rangesClasses(stays)
    // `animating` is a Framework7 field its types leave out (Framework7 9.4: set when a month change
    // starts, cleared before `monthYearChangeEnd`). Check it again when Framework7 is upgraded.
    if ((created as { animating?: boolean }).animating) {
      redrawAfterChange.current = true
    } else {
      created.update()
    }
  }, [stays])

  useImperativeHandle(
    ref,
    () => ({
      goToToday: () => {
        const todayMonth = monthWindow(todayInOslo()).from
        // Framework7 would slide to the month it is already on.
        if (todayMonth === shownMonth.current) return
        const today = fromIsoDate(todayMonth)
        calendar.current?.setYearMonth(today.getFullYear(), today.getMonth(), 300)
      },
    }),
    [],
  )

  return <div ref={container} className="month-calendar" />
}
