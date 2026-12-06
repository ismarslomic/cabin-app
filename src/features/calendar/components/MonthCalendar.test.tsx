import { act, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MonthCalendar, {
  type MonthCalendarHandle,
} from '@/features/calendar/components/MonthCalendar.tsx'
import type { Stay } from '@/features/calendar/lib/month-model.ts'
import { renderWithF7 } from '@/test/render-f7.tsx'

type Props = Parameters<typeof MonthCalendar>[0]

const stay = (
  reservationId: string,
  startDate: string,
  endDate: string,
  kind: Stay['kind'] = 'next',
): Stay => ({ reservationId, startDate, endDate, kind })

// The day cell of the month on show. Framework7 counts months from 0 in `data-date`.
function dayCell(container: HTMLElement, iso: string): HTMLElement {
  const [year, month, day] = iso.split('-').map(Number)
  const cell = container.querySelector<HTMLElement>(
    `.calendar-month-current .calendar-day[data-date="${year}-${(month ?? 1) - 1}-${day}"]`,
  )
  if (!cell) throw new Error(`No cell for ${iso}`)
  return cell
}

const monthValue = (container: HTMLElement) =>
  container.querySelector('.current-month-value')?.textContent

// Framework7 ends a month change on a `transitionend` event, which jsdom never fires.
async function endTransition(container: HTMLElement) {
  await act(async () => {
    container.querySelector('.calendar-months-wrapper')?.dispatchEvent(new Event('transitionend'))
    await Promise.resolve()
  })
}

function setup(props: Partial<Props> = {}) {
  const onMonthChange = vi.fn()
  const onDayTap = vi.fn()
  const ref = createRef<MonthCalendarHandle>()
  let setStays: (stays: Stay[]) => void = () => undefined
  let setHandlers: (handlers: Pick<Props, 'onMonthChange' | 'onDayTap'>) => void = () => undefined
  // Holds what a page holds in state, so a test can hand the calendar new stays or new callbacks.
  function Harness() {
    const [stays, set] = useState(props.stays ?? [])
    const [handlers, setH] = useState<Pick<Props, 'onMonthChange' | 'onDayTap'>>({
      onMonthChange,
      onDayTap,
    })
    setStays = set
    setHandlers = setH
    return <MonthCalendar ref={ref} stays={stays} {...handlers} />
  }
  const view = renderWithF7(<Harness />)
  return {
    ...view,
    ref,
    onMonthChange,
    onDayTap,
    setStays: (stays: Stay[]) => {
      act(() => {
        setStays(stays)
      })
    },
    setHandlers: (handlers: Pick<Props, 'onMonthChange' | 'onDayTap'>) => {
      act(() => {
        setHandlers(handlers)
      })
    },
  }
}

// The clock is fixed to Saturday 5 December 2026: the calendar opens on that month.
describe('MonthCalendar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T12:00:00Z') })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows one Norwegian month grid, also after the StrictMode double mount', async () => {
    const { container } = setup()

    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    expect(container.querySelectorAll('.calendar')).toHaveLength(1)
    // Monday first: the week header starts with "ma".
    expect(container.querySelector('.calendar-week-day')?.textContent?.toLowerCase()).toContain(
      'ma',
    )
  })

  it('draws a stay with the classes of its kind', async () => {
    const { container } = setup({ stays: [stay('r', '2026-12-08', '2026-12-10', 'current')] })

    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    expect(dayCell(container, '2026-12-08')).toHaveClass(
      'cabin-day-current',
      'calendar-day-selected-left',
    )
    expect(dayCell(container, '2026-12-09')).toHaveClass(
      'cabin-day-current',
      'calendar-day-selected-range',
    )
    expect(dayCell(container, '2026-12-10')).toHaveClass(
      'cabin-day-current',
      'calendar-day-selected-right',
    )
    expect(dayCell(container, '2026-12-11')).not.toHaveClass('cabin-day-current')
  })

  it('redraws the pills when new stays arrive, without a second calendar', async () => {
    const { container, setStays } = setup({ stays: [stay('a', '2026-12-08', '2026-12-10')] })
    await waitFor(() => {
      expect(dayCell(container, '2026-12-09')).toHaveClass('cabin-day-next')
    })

    setStays([stay('b', '2026-12-15', '2026-12-17', 'past')])

    await waitFor(() => {
      expect(dayCell(container, '2026-12-16')).toHaveClass('cabin-day-past')
    })
    expect(dayCell(container, '2026-12-09')).not.toHaveClass('cabin-day-next')
    expect(container.querySelectorAll('.calendar')).toHaveLength(1)
    expect(monthValue(container)).toBe('desember')
  })

  it('draws a one-day stay with the single-day class', async () => {
    const { container } = setup({ stays: [stay('r', '2026-12-12', '2026-12-12')] })

    await waitFor(() => {
      expect(dayCell(container, '2026-12-12')).toHaveClass('cabin-day-next', 'cabin-day-single')
    })
  })

  it('reports a tapped day as a yyyy-MM-dd date, and the stay keeps its pill class', async () => {
    const { container, onDayTap } = setup({ stays: [stay('r', '2026-12-08', '2026-12-10')] })
    await waitFor(() => {
      expect(dayCell(container, '2026-12-09')).toHaveClass('cabin-day-next')
    })

    await userEvent.click(dayCell(container, '2026-12-09'))

    expect(onDayTap).toHaveBeenCalledExactlyOnceWith('2026-12-09')
    expect(dayCell(container, '2026-12-09')).toHaveClass(
      'cabin-day-next',
      'calendar-day-selected-range',
    )
  })

  it('keeps every pill day after several taps on the same stay', async () => {
    const { container } = setup({ stays: [stay('r', '2026-12-08', '2026-12-10')] })
    await waitFor(() => {
      expect(dayCell(container, '2026-12-09')).toHaveClass('cabin-day-next')
    })

    await userEvent.click(dayCell(container, '2026-12-08'))
    await userEvent.click(dayCell(container, '2026-12-09'))
    await userEvent.click(dayCell(container, '2026-12-10'))

    expect(dayCell(container, '2026-12-08')).toHaveClass('calendar-day-selected-left')
    expect(dayCell(container, '2026-12-09')).toHaveClass('calendar-day-selected-range')
    expect(dayCell(container, '2026-12-10')).toHaveClass('calendar-day-selected-right')
  })

  it('reports the new month as its first day, and goes back to today', async () => {
    const { container, ref, onMonthChange } = setup()
    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    expect(onMonthChange).not.toHaveBeenCalled()

    await userEvent.click(container.querySelector('.calendar-next-month-button')!)
    await endTransition(container)
    await waitFor(() => {
      expect(onMonthChange).toHaveBeenCalledExactlyOnceWith('2027-01-01')
    })
    expect(monthValue(container)).toBe('januar')

    ref.current?.goToToday()
    await endTransition(container)
    await waitFor(() => {
      expect(onMonthChange).toHaveBeenLastCalledWith('2026-12-01')
    })
    expect(monthValue(container)).toBe('desember')
    expect(onMonthChange).toHaveBeenCalledTimes(2)
  })

  it('does not report the month that is already shown when going to today', async () => {
    const { container, ref, onMonthChange } = setup()
    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })

    ref.current?.goToToday()
    await endTransition(container)

    expect(onMonthChange).not.toHaveBeenCalled()
  })

  it('keeps the month the user is on when new stays arrive', async () => {
    const { container, setStays } = setup()
    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    await userEvent.click(container.querySelector('.calendar-next-month-button')!)
    await endTransition(container)
    expect(monthValue(container)).toBe('januar')

    setStays([stay('r', '2027-01-12', '2027-01-14')])

    await waitFor(() => {
      expect(dayCell(container, '2027-01-13')).toHaveClass('cabin-day-next')
    })
    expect(monthValue(container)).toBe('januar')
    expect(container.querySelectorAll('.calendar')).toHaveLength(1)
  })

  it('waits with new stays until a running month change has ended, and keeps reporting changes', async () => {
    const { container, setStays, onMonthChange } = setup()
    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    await userEvent.click(container.querySelector('.calendar-next-month-button')!)

    // The answer for the new stays arrives while the slide is still running.
    setStays([stay('r', '2027-01-12', '2027-01-14')])
    expect(container.querySelector('.cabin-day-next')).toBeNull()

    await endTransition(container)
    await waitFor(() => {
      expect(dayCell(container, '2027-01-13')).toHaveClass('cabin-day-next')
    })
    expect(onMonthChange).toHaveBeenCalledExactlyOnceWith('2027-01-01')

    // Framework7 is not stuck in its animation: the next change is reported too.
    await userEvent.click(container.querySelector('.calendar-next-month-button')!)
    await endTransition(container)
    await waitFor(() => {
      expect(onMonthChange).toHaveBeenLastCalledWith('2027-02-01')
    })
  })

  it('calls the latest callbacks, without rebuilding the grid', async () => {
    const { container, setHandlers, onDayTap, onMonthChange } = setup()
    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    const grid = container.querySelector('.calendar')
    const newTap = vi.fn()
    const newMonth = vi.fn()

    setHandlers({ onDayTap: newTap, onMonthChange: newMonth })
    await userEvent.click(dayCell(container, '2026-12-09'))
    await userEvent.click(container.querySelector('.calendar-next-month-button')!)
    await endTransition(container)

    expect(newTap).toHaveBeenCalledExactlyOnceWith('2026-12-09')
    await waitFor(() => {
      expect(newMonth).toHaveBeenCalledExactlyOnceWith('2027-01-01')
    })
    expect(onDayTap).not.toHaveBeenCalled()
    expect(onMonthChange).not.toHaveBeenCalled()
    expect(container.querySelector('.calendar')).toBe(grid)
  })

  it('removes the calendar when it unmounts', async () => {
    const { container, unmount } = setup()
    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    const holder = container.querySelector('.month-calendar')

    unmount()

    expect(holder?.children).toHaveLength(0)
  })

  describe('near midnight on a month change', () => {
    afterEach(() => {
      vi.unstubAllEnvs()
    })

    it('opens on the Oslo month, not the device month, without reporting it', async () => {
      // 23:30 UTC on 30 November is 00:30 on 1 December in Oslo, but still November in Los Angeles.
      vi.stubEnv('TZ', 'America/Los_Angeles')
      vi.setSystemTime(new Date('2026-11-30T23:30:00Z'))
      const { container, onMonthChange } = setup()

      await waitFor(() => {
        expect(monthValue(container)).toBe('desember')
      })
      expect(onMonthChange).not.toHaveBeenCalled()
    })
  })
})
