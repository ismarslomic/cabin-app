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
import { notifyReservationsChanged } from '@/features/reservations/index.ts'
import { loadProfile, resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { reloadForLogin } from '@/shared/lib/http.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { reservationList } from '@/test/reservation-list.ts'
import { vehicleTripsResponse } from '@/test/vehicle-trips.ts'

vi.mock('@/shared/lib/http.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/http.ts')>()),
  reloadForLogin: vi.fn(() => true),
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
      // The Kjøring tab is mounted for a family user and loads its trips.
      const trips = vehicleTripsResponse(url)
      if (trips) return Promise.resolve(trips)
      // The Kalender tab is mounted too and loads its month.
      if (url.startsWith('/api/reservations?'))
        return Promise.resolve(Response.json(reservationList()))
      return Promise.reject(new TypeError('Failed to fetch'))
    }),
  )
}

// The Kalender tab is mounted too and has buttons and skeletons of its own: look at Home only.
const homePage = () => document.querySelector('.page[data-name="home"]') as HTMLElement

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
    expect(homePage().querySelectorAll('.reservation-skeleton-avatar')).toHaveLength(8)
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
    // A dialog a test left open (the no-access alert) would keep the next one from opening.
    f7.dialog.close()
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

    // The Kalender tab is mounted too and fails the same way: look at Home only.
    await waitFor(() => {
      expect(within(homePage()).getByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    })
    await screen.findAllByText('Du har ikke tilgang til appen.')
    // The stats and the profile both failed: let every request settle before counting alerts.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(screen.getAllByText('Du har ikke tilgang til appen.')).toHaveLength(1)
    expect(within(homePage()).getByRole('link', { name: 'Prøv igjen' })).toBeInTheDocument()
  })

  it('hides the reserve button until the profile is known', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : ''
        if (url === '/api/me') return new Promise<Response>(() => undefined)
        if (url === '/api/stats') return Promise.resolve(Response.json(empty))
        if (url.startsWith('/api/reservations?'))
          return Promise.resolve(Response.json(reservationList()))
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

    expect(await within(homePage()).findByText('Dette året')).toBeInTheDocument()
    const visits = within(homePage())
      .getByText('Besøk', { selector: '.stat-card-label' })
      .closest('.card') as HTMLElement
    expect(within(visits).getByText('8')).toBeInTheDocument()
    const nights = within(homePage())
      .getByText('Netter', { selector: '.stat-card-label' })
      .closest('.card') as HTMLElement
    expect(within(nights).getByText('32')).toBeInTheDocument()
    const km = within(homePage())
      .getByText('Kjørte km', { selector: '.stat-card-label' })
      .closest('.card') as HTMLElement
    expect(km.querySelector('.stat-card-value')?.textContent).toBe('1\u00a0240')
  })

  it('shows 0 when there is no driving distance', async () => {
    stubApi({}, { ...year, totalDistanceKm: null })
    renderApp()
    await loaded()

    const km = (
      await within(homePage()).findByText('Kjørte km', { selector: '.stat-card-label' })
    ).closest('.card') as HTMLElement
    expect(within(km).getByText('0')).toBeInTheDocument()
  })

  it('offers a retry when the data cannot be loaded', async () => {
    renderApp()

    // The Kalender tab is mounted too and fails the same way: look at Home only.
    await waitFor(() => {
      expect(within(homePage()).getByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    })
    stubApi({})
    await userEvent.click(within(homePage()).getByRole('link', { name: 'Prøv igjen' }))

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

  it('fetches the stats again, without a skeleton, when reservations change elsewhere in the app', async () => {
    stubApi({})
    renderApp()
    await loaded()
    const visits = () =>
      within(
        within(homePage())
          .getByText('Besøk', { selector: '.stat-card-label' })
          .closest('.card') as HTMLElement,
      )
    expect(visits().getByText('8')).toBeInTheDocument()

    // A reservation was changed from another tab: the stats now say 9 visits.
    stubApi({}, { ...year, visits: 9 })
    act(() => {
      notifyReservationsChanged()
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(visits().getByText('9')).toBeInTheDocument()
    })
  })

  describe('editing a reservation', () => {
    const stored = {
      id: next.reservationId,
      version: 1,
      startTime: '2026-11-10T15:00:00Z',
      endTime: '2026-11-12T12:00:00Z',
      startDate: '2026-11-10',
      endDate: '2026-11-12',
      status: 'UPCOMING',
      guests: [
        {
          guestId: 'g1',
          firstName: 'Kari',
          lastName: 'Test',
          stayStartDate: '2026-11-10',
          stayEndDate: '2026-11-12',
        },
        {
          guestId: 'g2',
          firstName: 'Ola',
          lastName: 'Test',
          stayStartDate: '2026-11-10',
          stayEndDate: '2026-11-12',
        },
      ],
      createdTime: '2026-06-01T09:15:00Z',
      createdBy: 'g1',
    }
    const allGuests = [
      { id: 'g1', firstName: 'Kari', lastName: 'Test', isFamily: true },
      { id: 'g2', firstName: 'Ola', lastName: 'Test', isFamily: true },
    ]

    interface EditorStub {
      role?: 'ADMIN' | 'FAMILY_USER' | 'GUEST_USER'
      live?: Partial<LiveStats>
      reservation?: (id: string) => Response
      put?: () => Response
      del?: () => Response
    }

    // The Home stats plus what the editor loads and sends, for any reservation id.
    function stubEditor({
      role = 'FAMILY_USER',
      live = { nextReservation: next },
      reservation = (id) => Response.json({ ...stored, id }),
      put = () => Response.json(stored),
      del = () => new Response(null, { status: 204 }),
    }: EditorStub = {}) {
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
          const url = typeof input === 'string' ? input : ''
          const trips = vehicleTripsResponse(url)
          if (trips) return Promise.resolve(trips)
          const match = /^\/api\/reservations\/([^/?]+)(\?.*)?$/.exec(url)
          if (url === '/api/stats') return Promise.resolve(Response.json({ ...empty, ...live }))
          if (url === '/api/stats/current-year') return Promise.resolve(Response.json(year))
          if (url === '/api/me') return Promise.resolve(Response.json({ id: 'g1', role }))
          if (url === '/api/guests') return Promise.resolve(Response.json(allGuests))
          if (match?.[1] && init?.method === 'PUT') return Promise.resolve(put())
          if (match?.[1] && init?.method === 'DELETE') return Promise.resolve(del())
          if (match?.[1]) return Promise.resolve(reservation(match[1]))
          if (url.startsWith('/api/reservations?'))
            return Promise.resolve(Response.json(reservationList()))
          return Promise.reject(new TypeError('Failed to fetch'))
        }),
      )
    }

    // The editor loads one reservation by id; the list of booked days has a query string.
    const byIdCalls = () =>
      vi
        .mocked(fetch)
        .mock.calls.map((call) => call[0] as string)
        .filter((url) => url.startsWith('/api/reservations/') && !url.includes('/vehicle-trips'))

    const statsCalls = () =>
      vi.mocked(fetch).mock.calls.filter((call) => call[0] === '/api/stats').length

    const nextCard = () => screen.findByRole('link', { name: /Neste besøk/ })

    it('opens the editor for the reservation when its card is tapped', async () => {
      stubEditor()
      const user = userEvent.setup()
      renderApp()
      const card = await nextCard()
      // The editor is not loaded (and has no id to load) until a card is tapped.
      expect(byIdCalls()).toEqual([])

      await user.click(card)

      expect(await screen.findByText('Rediger reservasjon')).toBeInTheDocument()
      expect(fetch).toHaveBeenCalledWith(
        `/api/reservations/${next.reservationId}`,
        expect.anything(),
      )
      expect(await screen.findByText('Gjester (2)')).toBeInTheDocument()
    })

    it('makes the card tappable for an admin', async () => {
      stubEditor({ role: 'ADMIN' })
      renderApp()

      expect(await nextCard()).toBeInTheDocument()
    })

    it('opens the editor for the current visit with its own reservation id', async () => {
      stubEditor({ live: { isOccupied: true, currentReservation: current, nextReservation: next } })
      const user = userEvent.setup()
      renderApp()

      await user.click(await screen.findByRole('link', { name: /Gjeldende besøk/ }))

      expect(await screen.findByText('Gjester (2)')).toBeInTheDocument()
      // StrictMode runs the effect twice: the same request, never one for the next visit.
      expect(new Set(byIdCalls())).toEqual(new Set([`/api/reservations/${current.reservationId}`]))
    })

    it('leaves the card as plain text for a guest user', async () => {
      stubEditor({ role: 'GUEST_USER' })
      renderApp()
      await loaded()

      await screen.findByText('Om 8 dager')
      // Wait until the profile is in the store, or the card is plain only because it is loading.
      await act(async () => {
        await loadProfile()
      })
      expect(screen.queryByRole('link', { name: /Neste besøk/ })).not.toBeInTheDocument()
    })

    it('leaves the card as plain text until the profile is known', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL) => {
          const url = typeof input === 'string' ? input : ''
          if (url === '/api/me') return new Promise<Response>(() => undefined)
          if (url === '/api/stats') {
            return Promise.resolve(Response.json({ ...empty, nextReservation: next }))
          }
          if (url.startsWith('/api/reservations?'))
            return Promise.resolve(Response.json(reservationList()))
          return Promise.resolve(Response.json(year))
        }),
      )
      renderApp()
      await loaded()

      expect(await screen.findByText('Om 8 dager')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /Neste besøk/ })).not.toBeInTheDocument()
    })

    it('fetches the stats again after a save', async () => {
      stubEditor()
      const user = userEvent.setup()
      renderApp()
      await user.click(await nextCard())
      await screen.findByText('Gjester (2)')
      const before = statsCalls()

      const row = screen.getByText('Ola Test').closest('li') as HTMLElement
      await user.click(within(row).getByRole('link', { name: 'Fjern gjest' }))
      await user.click(screen.getByRole('link', { name: 'Lagre' }))

      await waitFor(() => {
        expect(statsCalls()).toBeGreaterThan(before)
      })
    })

    it('fetches the stats again after a delete', async () => {
      stubEditor()
      const user = userEvent.setup()
      renderApp()
      await user.click(await nextCard())
      await screen.findByText('Gjester (2)')
      const before = statsCalls()

      await user.click(screen.getByRole('link', { name: 'Slett reservasjon' }))
      await user.click(await screen.findByText('Slett'))

      await waitFor(() => {
        expect(statsCalls()).toBeGreaterThan(before)
      })
    })

    it('fetches the stats again when the reservation turns out to be gone', async () => {
      stubEditor({
        reservation: () => Response.json({ code: 'NOT_FOUND', message: 'x' }, { status: 404 }),
      })
      const user = userEvent.setup()
      renderApp()
      await user.click(await nextCard())
      const before = statsCalls()

      expect(await screen.findByText('Reservasjonen finnes ikke lenger.')).toBeInTheDocument()
      await user.click(screen.getByText('OK'))

      await waitFor(() => {
        expect(statsCalls()).toBeGreaterThan(before)
      })
    })

    it('does not fetch the stats again when the editor is closed without a change', async () => {
      stubEditor()
      const user = userEvent.setup()
      renderApp()
      await user.click(await nextCard())
      await screen.findByText('Gjester (2)')
      const before = statsCalls()
      const byIdBefore = byIdCalls().length
      expect(document.querySelector('.popup.modal-in')).not.toBeNull()

      await user.click(screen.getByRole('link', { name: 'Avbryt' }))
      await waitFor(() => {
        expect(document.querySelector('.popup.modal-in')).toBeNull()
      })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20))
      })

      expect(statsCalls()).toBe(before)
      // The closed editor does not load anything (it has no id of its own to load).
      expect(byIdCalls()).toHaveLength(byIdBefore)
    })
  })
})
