import { screen } from '@testing-library/react'
import { Page } from 'framework7-react'
import { describe, expect, it } from 'vitest'
import CheckInOutSection from '@/features/reservations/components/CheckInOutSection.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

const TODAY = '2026-12-06'

const checkIn = { time: '2026-11-30T15:12:00Z', sourceName: 'CHECK_IN_SENSOR' }
const checkOut = { time: '2026-12-01T11:48:00Z', sourceName: 'VEHICLE_TRIP' }

function renderSection(props: Partial<Parameters<typeof CheckInOutSection>[0]>) {
  renderWithF7(
    <Page>
      <CheckInOutSection today={TODAY} {...props} />
      <p>after</p>
    </Page>,
  )
}

describe('CheckInOutSection', () => {
  it('shows check-in and check-out with Oslo day, time and source', async () => {
    renderSection({ checkIn, checkOut })

    expect(await screen.findByText('Innsjekk og utsjekk')).toBeInTheDocument()
    expect(screen.getByText('Innsjekk')).toBeInTheDocument()
    expect(screen.getByText('Via sensor')).toBeInTheDocument()
    expect(screen.getByText('man 30. nov. 16:12')).toBeInTheDocument()
    expect(screen.getByText('Utsjekk')).toBeInTheDocument()
    expect(screen.getByText('Via bilturer')).toBeInTheDocument()
    expect(screen.getByText('tir 1. des. 12:48')).toBeInTheDocument()
  })

  it('writes yesterday and today as day words', async () => {
    renderSection({
      checkIn: { time: '2026-12-05T15:12:00Z', sourceName: 'CHECK_IN_SENSOR' },
      checkOut: { time: '2026-12-06T11:48:00Z', sourceName: 'VEHICLE_TRIP' },
    })

    expect(await screen.findByText('I går 16:12')).toBeInTheDocument()
    expect(screen.getByText('I dag 12:48')).toBeInTheDocument()
  })

  it('shows only the check-in when there is no check-out yet', async () => {
    renderSection({ checkIn: { ...checkIn, sourceName: 'CALENDAR_EVENT' } })

    expect(await screen.findByText('Innsjekk')).toBeInTheDocument()
    expect(screen.getByText('Fra kalenderen')).toBeInTheDocument()
    expect(screen.queryByText('Utsjekk')).not.toBeInTheDocument()
  })

  it('writes the day in Oslo time when it differs from the UTC day', async () => {
    renderSection({ checkOut: { time: '2026-12-01T23:30:00Z', sourceName: 'VEHICLE_TRIP' } })

    expect(await screen.findByText('ons 2. des. 00:30')).toBeInTheDocument()
  })

  it('still shows the time for a source it does not know', async () => {
    renderSection({
      checkIn: { time: checkIn.time, sourceName: 'NEW_SOURCE' },
    })

    expect(await screen.findByText('man 30. nov. 16:12')).toBeInTheDocument()
    expect(document.querySelector('.check-event-source')).toBeNull()
  })

  it('shows an icon for each known source', async () => {
    renderSection({
      checkIn: { ...checkIn, sourceName: 'CHECK_IN_SENSOR' },
      checkOut: { ...checkOut, sourceName: 'VEHICLE_TRIP' },
    })
    await screen.findByText('Via sensor')
    expect(document.querySelector('svg.lucide-radio')).not.toBeNull()
    expect(document.querySelector('svg.lucide-car')).not.toBeNull()
  })

  it('shows the calendar icon for a calendar event', async () => {
    renderSection({ checkIn: { ...checkIn, sourceName: 'CALENDAR_EVENT' } })
    await screen.findByText('Fra kalenderen')
    expect(document.querySelector('svg.lucide-calendar-days')).not.toBeNull()
  })

  it.each(['CHECK_IN_SENSOR', 'VEHICLE_TRIP', 'CALENDAR_EVENT'])(
    'has both an icon and a text for %s',
    async (sourceName) => {
      renderSection({ checkIn: { ...checkIn, sourceName } })

      await screen.findByText('Innsjekk')
      expect(document.querySelector('.check-event-source svg')).not.toBeNull()
      expect(document.querySelector('.check-event-source')?.textContent).not.toBe('')
    },
  )

  it('shows nothing when there is neither', async () => {
    renderSection({})

    expect(await screen.findByText('after')).toBeInTheDocument()
    expect(screen.queryByText('Innsjekk og utsjekk')).not.toBeInTheDocument()
  })
})
