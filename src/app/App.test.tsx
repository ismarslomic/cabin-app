import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import { resetVehicleTripsStore } from '@/features/driving/api/vehicle-trips-store.ts'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { notifyReservationsChanged } from '@/features/reservations/index.ts'
import { reservationList } from '@/test/reservation-list.ts'
import { vehicleTripsResponse } from '@/test/vehicle-trips.ts'

// The tab links in the bottom toolbar (other links, e.g. segmented buttons, can share their names).
const tabLink = async (name: string) =>
  within(await screen.findByRole('navigation', { name: 'Hovedmeny' })).getByRole('link', { name })

/** Answers `/api/me` with a role (or never, to keep the profile loading) and the trips with none. */
function stubUser(role: 'ADMIN' | 'FAMILY_USER' | 'GUEST_USER' | 'pending') {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : ''
      if (url === '/api/me')
        return role === 'pending'
          ? new Promise<Response>(() => undefined)
          : Promise.resolve(Response.json({ id: 'g1', role }))
      const trips = vehicleTripsResponse(url)
      if (trips) return Promise.resolve(trips)
      if (url.startsWith('/api/reservations?'))
        return Promise.resolve(Response.json(reservationList()))
      return Promise.reject(new TypeError('Failed to fetch'))
    }),
  )
}

describe('App', () => {
  afterEach(() => {
    resetProfileStore()
    resetVehicleTripsStore()
    window.history.replaceState(null, '', '/')
  })

  it('renders the home page', async () => {
    // StrictMode, like main.tsx: Framework7 must survive the double mount.
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    expect(await screen.findByText('Slomic smarthytte')).toBeInTheDocument()
  })

  it('has a bottom tab bar with the four main views for a family user', async () => {
    stubUser('FAMILY_USER')
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const nav = await screen.findByRole('navigation', { name: 'Hovedmeny' })
    for (const name of ['Hjem', 'Kalender', 'Statistikk', 'Kjøring']) {
      expect(await within(nav).findByRole('link', { name })).toBeInTheDocument()
    }
  })

  it('has no Kjøring tab for a guest user', async () => {
    stubUser('GUEST_USER')
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const nav = await screen.findByRole('navigation', { name: 'Hovedmeny' })
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/me', expect.anything())
    })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Hjem', 'Kalender', 'Statistikk'])
  })

  it('has no Kjøring tab while the profile loads, and asks nothing of the trips API', async () => {
    stubUser('pending')
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const nav = await screen.findByRole('navigation', { name: 'Hovedmeny' })
    expect(within(nav).queryByRole('link', { name: 'Kjøring' })).not.toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('vehicle-trips'),
      expect.anything(),
    )
  })

  it('has no Kjøring tab when the profile cannot be loaded', async () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const nav = await screen.findByRole('navigation', { name: 'Hovedmeny' })
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/me', expect.anything())
    })
    expect(within(nav).queryByRole('link', { name: 'Kjøring' })).not.toBeInTheDocument()
  })

  it('opens Home when the URL is a tab that the role does not get', async () => {
    stubUser('GUEST_USER')
    window.history.replaceState(null, '', '/kjoring/')
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    expect(await tabLink('Hjem')).toHaveClass('tab-link-active')
  })

  it('switches view when a tab is pressed', async () => {
    // The Kalender tab loads its month: an empty one is enough to see its content.
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        typeof input === 'string' && input.startsWith('/api/reservations?')
          ? Promise.resolve(Response.json(reservationList()))
          : Promise.reject(new TypeError('Failed to fetch')),
      ),
    )
    const user = userEvent.setup()
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    await user.click(await tabLink('Kalender'))

    expect(await screen.findByText(/Ingen besøk i /)).toBeInTheDocument()
  })

  it('marks only the selected tab as active', async () => {
    const user = userEvent.setup()
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    await user.click(await tabLink('Kalender'))
    await user.click(await tabLink('Statistikk'))

    await screen.findByText('Dager på hytta per måned')
    const nav = screen.getByRole('navigation', { name: 'Hovedmeny' })
    const active = within(nav)
      .getAllByRole('link')
      .filter((l) => l.classList.contains('tab-link-active'))
    expect(active.map((l) => l.textContent)).toEqual(['Statistikk'])
  })

  it('puts the selected tab path in the URL', async () => {
    stubUser('FAMILY_USER')
    const user = userEvent.setup()
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const nav = await screen.findByRole('navigation', { name: 'Hovedmeny' })
    await user.click(await within(nav).findByRole('link', { name: 'Kjøring' }))

    expect(window.location.pathname).toBe('/kjoring/')
  })

  it('opens the tab that matches the URL', async () => {
    window.history.replaceState(null, '', '/statistikk/')
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const link = await tabLink('Statistikk')

    expect(link).toHaveClass('tab-link-active')
  })

  it('shows a reservation change made on another tab in the list of the Kalender tab', async () => {
    const reservation = (id: string, startDate: string, endDate: string) => ({
      id,
      startDate,
      endDate,
      startTime: `${startDate}T15:00:00Z`,
      endTime: `${endDate}T12:00:00Z`,
      remainingNights: 0,
      daysUntil: 3,
      reservationOrder: 1,
      reservationOrderInYear: 1,
      guests: [],
    })
    let everyReservation = reservationList({
      previous: [reservation('p', '2026-01-01', '2026-01-03')],
    })
    const live = {
      isOccupied: false,
      allTimeVisits: 0,
      allTimeNights: 0,
      allTimeUniqueGuests: 0,
      guestFunFacts: [],
      cabinFunFacts: [],
      nextVisitFunFacts: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : ''
        if (url === '/api/reservations') return Promise.resolve(Response.json(everyReservation))
        if (url.startsWith('/api/reservations?'))
          return Promise.resolve(Response.json(reservationList()))
        if (url === '/api/stats') return Promise.resolve(Response.json(live))
        if (url === '/api/stats/current-year')
          return Promise.resolve(
            Response.json({ year: 2026, visits: 0, totalNights: 0, totalDistanceKm: 0 }),
          )
        if (url === '/api/me')
          return Promise.resolve(Response.json({ id: 'g1', role: 'FAMILY_USER' }))
        return Promise.reject(new TypeError('Failed to fetch'))
      }),
    )
    const user = userEvent.setup()
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    // Home first, then Kalender > Liste, then back to Home: every page stays mounted from here on.
    await screen.findByText('Slomic smarthytte')
    await user.click(await tabLink('Kalender'))
    await user.click(await screen.findByRole('link', { name: 'Liste' }))
    expect(await screen.findByText('Tidligere besøk')).toBeInTheDocument()
    await user.click(await tabLink('Hjem'))

    // A reservation is created from Home (the API call tells the app, as the real one does).
    everyReservation = reservationList({
      previous: [reservation('p', '2026-01-01', '2026-01-03')],
      next: [reservation('n', '2026-12-20', '2026-12-22')],
    })
    act(() => {
      notifyReservationsChanged()
    })
    await user.click(await tabLink('Kalender'))

    expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
    expect(screen.getByText('Neste (1)')).toBeInTheDocument()
  })
})
