import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import type {
  CurrentYearStats,
  LiveStats,
  ReservationGuest,
} from '@/features/home/api/stats-api.ts'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { reloadForLogin } from '@/shared/lib/http.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'

vi.mock('@/shared/lib/http.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/http.ts')>()),
  reloadForLogin: vi.fn(),
}))

const guest = (id: string, firstName: string) =>
  ({
    guestId: id,
    firstName,
    stayStartDate: '2026-11-01',
    stayEndDate: '2026-11-03',
  }) as ReservationGuest

const year: CurrentYearStats = { year: 2026, visits: 8, totalNights: 32, totalDistanceKm: 1240 }

const empty: LiveStats = {
  isOccupied: false,
  allTimeVisits: 0,
  allTimeNights: 0,
  allTimeUniqueGuests: 0,
  guestFunFacts: [],
  cabinFunFacts: [],
  nextVisitFunFacts: [],
}

const current = {
  reservationId: 'a3f9c2e17b4d4e5f8a1b2c3d4e5f6a7b',
  startDate: '2026-11-01',
  endDate: '2026-11-03',
  remainingNights: 1,
  reservationOrder: 42,
  reservationOrderInYear: 7,
  guests: [guest('g1', 'Kari'), guest('g2', 'Ola')],
}

const next = {
  reservationId: 'b4a0d3f28c5e5f6a9b2c3d4e5f6a7b8c',
  startDate: '2026-11-10',
  endDate: '2026-11-12',
  daysUntil: 8,
  reservationOrder: 43,
  reservationOrderInYear: 8,
  guests: ['a', 'b', 'c', 'd', 'e'].map((id) => guest(id, id.toUpperCase())),
}

function stubApi(
  live: Partial<LiveStats>,
  yearStats: CurrentYearStats = year,
  role: 'ADMIN' | 'FAMILY_USER' | 'GUEST_USER' = 'FAMILY_USER',
) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : ''
      if (url === '/api/stats') return Promise.resolve(Response.json({ ...empty, ...live }))
      if (url === '/api/stats/current-year') return Promise.resolve(Response.json(yearStats))
      if (url === '/api/me') return Promise.resolve(Response.json({ id: 'g1', role }))
      return Promise.reject(new TypeError('Failed to fetch'))
    }),
  )
}

/** The page shows a skeleton until the data has loaded. */
async function loaded() {
  await waitFor(() => {
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
}

function renderApp() {
  return render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

describe('HomePage', () => {
  it('has the logo as large title and a text title for the collapsed bar', async () => {
    stubApi({})
    renderApp()

    expect(await screen.findByRole('img', { name: 'Slomic Smarthytte' })).toHaveAttribute(
      'src',
      '/logo/slomic-full-dark.svg',
    )
    expect(screen.getByText('Slomic smarthytte')).toBeInTheDocument()
  })

  it('shows a skeleton of the sections while the data loads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => undefined)),
    )
    const { container } = renderApp()

    expect(await screen.findByRole('status')).toHaveTextContent('Laster …')
    for (const title of ['Gjeldende besøk', 'Neste besøk', 'Dette året']) {
      expect(screen.getByText(title)).toBeInTheDocument()
    }
    const texts = Array.from(container.querySelectorAll('.skeleton-text'))
    expect(texts.length).toBeGreaterThan(0)
    // The skeleton font has ASCII glyphs only; other characters would render as real letters.
    for (const text of texts) expect(text.textContent).toMatch(/^[\x20-\x7e]+$/)
    expect(container.querySelectorAll('.home-skeleton-avatar')).toHaveLength(8)
    // A neutral placeholder for the reserve button; the real one has an accent that depends on the data.
    expect(container.querySelector('.home-skeleton-button')).not.toBeNull()
    expect(screen.queryByRole('link', { name: /Reserver ny/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Ingen planlagte besøk')).not.toBeInTheDocument()
  })

  it('replaces the skeleton with the content when the data has loaded', async () => {
    stubApi({})
    const { container } = renderApp()

    expect(await screen.findByText('Ingen planlagte besøk')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(container.querySelector('.skeleton-text')).toBeNull()
  })

  it('shows the empty state and a filled reserve button without reservations', async () => {
    stubApi({})
    renderApp()

    expect(await screen.findByText('Ingen planlagte besøk')).toBeInTheDocument()
    expect(screen.queryByText('Gjeldende besøk')).not.toBeInTheDocument()
    expect(screen.queryByText('Neste besøk')).not.toBeInTheDocument()
    const button = await screen.findByRole('link', { name: /Reserver ny/ })
    expect(button).toHaveClass('button-fill')
    // The button sits inside the empty-state card.
    expect(button.closest('.empty-reservations')).not.toBeNull()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    resetProfileStore()
    resetFailureFeedback()
  })

  it('uses today in Oslo, not the phone date, to dim guests who have left', async () => {
    // A phone in New York: it is still 3 November there (18:30), but 00:30 on 4 November in Oslo,
    // so the guests' stays (to 3 November) are over.
    vi.stubEnv('TZ', 'America/New_York')
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-03T23:30:00Z') })
    stubApi({ isOccupied: true, currentReservation: current })
    const { container } = renderApp()
    await loaded()

    await screen.findByText('Gjeldende besøk')
    expect(container.querySelectorAll('.avatar-stack-absent')).toHaveLength(2)
  })

  it('shows the current reservation with a tonal reserve button', async () => {
    // Only Date is faked: the guests' stays (2026-11-01 to 2026-11-03) include this day.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-02T12:00:00Z') })
    stubApi({ isOccupied: true, currentReservation: current })
    renderApp()
    await loaded()

    expect(await screen.findByText('Gjeldende besøk')).toBeInTheDocument()
    expect(screen.getByText('søn 1. nov. – tir 3. nov.')).toBeInTheDocument()
    expect(screen.getByText('På hytta nå · 1 natt igjen')).toBeInTheDocument()
    expect(screen.getByText('#7')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Gjester: Kari, Ola' })).toBeInTheDocument()
    expect(screen.queryByText('Neste besøk')).not.toBeInTheDocument()
    const button = await screen.findByRole('link', { name: /Reserver ny/ })
    expect(button).toHaveClass('button-tonal')
    expect(button.closest('.empty-reservations')).toBeNull()
  })

  it('shows the next reservation alone with a filled reserve button', async () => {
    stubApi({ nextReservation: next })
    renderApp()
    await loaded()

    expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
    expect(screen.getByText('Om 8 dager')).toBeInTheDocument()
    expect(screen.getByText('#8')).toBeInTheDocument()
    expect(screen.queryByText('Gjeldende besøk')).not.toBeInTheDocument()
    expect(screen.queryByText('Ingen planlagte besøk')).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Reserver ny/ })).toHaveClass('button-fill')
  })

  it('hides the reserve button from a guest user', async () => {
    stubApi({ nextReservation: next }, year, 'GUEST_USER')
    renderApp()

    await screen.findByText('Neste besøk')
    // Wait until the profile has been read, or the button is hidden only because it is loading.
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/me', expect.anything())
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(screen.queryByRole('link', { name: /Reserver ny/ })).not.toBeInTheDocument()
  })

  it('shows one no-access alert and an error with a retry when the user has no access', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(Response.json({ code: 'FORBIDDEN', message: 'x' }, { status: 403 })),
      ),
    )
    renderApp()

    expect(await screen.findByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    await screen.findAllByText('Du har ikke tilgang til appen.')
    // The stats and the profile both failed: let every request settle before counting alerts.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(screen.getAllByText('Du har ikke tilgang til appen.')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Prøv igjen' })).toBeInTheDocument()
  })

  it('hides the reserve button until the profile is known', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : ''
        if (url === '/api/me') return new Promise<Response>(() => undefined)
        if (url === '/api/stats') return Promise.resolve(Response.json(empty))
        return Promise.resolve(Response.json(year))
      }),
    )
    renderApp()

    expect(await screen.findByText('Ingen planlagte besøk')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Reserver ny/ })).not.toBeInTheDocument()
  })

  it('opens the flow for a new reservation from the reserve button', async () => {
    stubApi({})
    const user = userEvent.setup()
    renderApp()

    await user.click(await screen.findByRole('link', { name: /Reserver ny/ }))

    expect(await screen.findByText('Ny reservasjon')).toBeInTheDocument()
  })

  it('shows both reservations, "+N" for extra guests and an outlined reserve button', async () => {
    stubApi({ isOccupied: true, currentReservation: current, nextReservation: next })
    renderApp()
    await loaded()

    expect(await screen.findByText('Gjeldende besøk')).toBeInTheDocument()
    expect(screen.getByText('Neste besøk')).toBeInTheDocument()
    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Reserver ny/ })).toHaveClass('button-outline')
  })

  it('shows the year statistics', async () => {
    stubApi({})
    renderApp()
    await loaded()

    expect(await screen.findByText('Dette året')).toBeInTheDocument()
    const visits = screen
      .getByText('Besøk', { selector: '.year-stat-label' })
      .closest('.card') as HTMLElement
    expect(within(visits).getByText('8')).toBeInTheDocument()
    const nights = screen
      .getByText('Netter', { selector: '.year-stat-label' })
      .closest('.card') as HTMLElement
    expect(within(nights).getByText('32')).toBeInTheDocument()
    const km = screen
      .getByText('Kjørte km', { selector: '.year-stat-label' })
      .closest('.card') as HTMLElement
    expect(km.querySelector('.year-stat-value')?.textContent).toBe('1\u202f240')
  })

  it('shows 0 when there is no driving distance', async () => {
    stubApi({}, { ...year, totalDistanceKm: null })
    renderApp()
    await loaded()

    const km = (await screen.findByText('Kjørte km', { selector: '.year-stat-label' })).closest(
      '.card',
    ) as HTMLElement
    expect(within(km).getByText('0')).toBeInTheDocument()
  })

  it('offers a retry when the data cannot be loaded', async () => {
    renderApp()

    expect(await screen.findByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    stubApi({})
    await userEvent.click(screen.getByRole('link', { name: 'Prøv igjen' }))

    expect(await screen.findByText('Ingen planlagte besøk')).toBeInTheDocument()
  })

  it('reloads the page to sign in again when the session has expired', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    renderApp()

    await waitFor(() => {
      expect(reloadForLogin).toHaveBeenCalled()
    })
    expect(screen.queryByText(/Økten din/)).not.toBeInTheDocument()
  })

  it('has a decorative photo hero behind the title', async () => {
    stubApi({})
    const { container } = renderApp()

    await screen.findByText('Dette året')

    const hero = container.querySelector<HTMLElement>('.home-hero')
    expect(hero).toHaveAttribute('aria-hidden', 'true')
    expect(hero?.style.getPropertyValue('--hero-image')).toMatch(/\/images\/hero-\w+\.webp/)
  })

  it('picks another photo and reloads the data when the page is pulled down to refresh', async () => {
    stubApi({})
    const done = vi.fn()
    const { container } = renderApp()
    await screen.findByText('Dette året')
    const heroImage = () =>
      Array.from(container.querySelectorAll<HTMLElement>('.home-hero'))
        .at(-1)
        ?.style.getPropertyValue('--hero-image')
    const before = heroImage()
    const callsBefore = vi.mocked(fetch).mock.calls.length

    await act(async () => {
      const content = container.querySelector('.page[data-name="home"] .page-content')
      f7.emit('ptrRefresh', content, done)
      await Promise.resolve()
    })

    expect(heroImage()).toMatch(/\/images\/hero-\w+\.webp/)
    expect(heroImage()).not.toBe(before)
    expect(done).toHaveBeenCalled()
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(callsBefore)
  })
})
