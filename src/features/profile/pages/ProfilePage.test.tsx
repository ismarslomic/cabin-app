import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import type { Profile } from '@/features/profile/api/types.ts'
import { reloadForLogin } from '@/shared/lib/http.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { reservationList } from '@/test/reservation-list.ts'
import { vehicleTripsResponse } from '@/test/vehicle-trips.ts'

vi.mock('@/shared/lib/http.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/http.ts')>()),
  reloadForLogin: vi.fn(() => true),
}))

const profile: Profile = {
  id: 'g1',
  name: 'Kari Nordmann',
  firstName: 'Kari',
  lastName: 'Nordmann',
  email: 'kari@example.com',
  birthYear: 1985,
  gender: 'FEMALE',
  isFamily: true,
  role: 'FAMILY_USER',
  version: 3,
  avatarUrl: null,
}

/** Answers the API calls of the app; `posts` collects the update bodies. */
function stubApi(
  options: { me?: () => Response; posts?: unknown[]; update?: () => Response } = {},
) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : ''
    if (url === '/api/me' && init?.method === 'PUT') {
      options.posts?.push(JSON.parse(init.body as string))
      return Promise.resolve(options.update?.() ?? Response.json(profile))
    }
    if (url === '/api/me') return Promise.resolve(options.me?.() ?? Response.json(profile))
    // The Kjøring tab is mounted for a family user and loads its trips.
    const trips = vehicleTripsResponse(url)
    if (trips) return Promise.resolve(trips)
    // The Kalender tab is mounted too and loads its month.
    if (url.startsWith('/api/reservations?'))
      return Promise.resolve(Response.json(reservationList()))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const openEditPage = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('link', { name: 'Rediger' }))
  await screen.findByDisplayValue('Kari')
}

const openProfile = async () => {
  const user = userEvent.setup()
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  const links = await screen.findAllByRole('link', { name: 'Profil' })
  // jsdom has no CSS transitions, so a Framework7 page transition would never finish.
  ;(f7.views as unknown as { params: { animate: boolean } }[]).forEach((view) => {
    view.params.animate = false
  })
  await user.click(links[0])
  await vi.waitFor(() => {
    expect(document.querySelector('.page[data-name="profile"]')).not.toBeNull()
  })
  return user
}

describe('profile', () => {
  beforeEach(() => {
    vi.mocked(reloadForLogin).mockClear()
    resetProfileStore()
    resetFailureFeedback()
  })
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('opens from the avatar in the navbar and shows the profile', async () => {
    stubApi()

    await openProfile()

    const list = await screen.findByRole('list')
    expect(await within(list).findByText('kari@example.com')).toBeInTheDocument()
    for (const text of ['1985', 'Kvinne', 'Ja']) {
      expect(within(list).getByText(text)).toBeInTheDocument()
    }
    // The title "Familie" and the role "Familie".
    expect(within(list).getAllByText('Familie')).toHaveLength(2)
  })

  it('reloads the page to sign in again when the session has expired', async () => {
    stubApi({ me: () => new Response(null, { status: 401 }) })

    await openProfile()

    await vi.waitFor(() => {
      expect(reloadForLogin).toHaveBeenCalled()
    })
    expect(screen.queryByText(/Økten din/)).not.toBeInTheDocument()
  })

  it('lets the user try again after an error', async () => {
    let fail = true
    stubApi({ me: () => (fail ? new Response(null, { status: 500 }) : Response.json(profile)) })
    const user = await openProfile()

    expect(await screen.findByRole('alert')).toHaveTextContent('Kunne ikke hente profilen.')
    fail = false
    await user.click(screen.getByRole('link', { name: 'Prøv igjen' }))

    expect(await screen.findByText('kari@example.com')).toBeInTheDocument()
  })

  it('saves the changes from the edit page', async () => {
    const posts: unknown[] = []
    stubApi({ posts })
    const user = await openProfile()

    await openEditPage(user)
    const firstName = screen.getByDisplayValue('Kari')
    await user.clear(firstName)
    await user.type(firstName, 'Kristin')
    await user.selectOptions(screen.getByRole('combobox'), 'MALE')
    await user.click(screen.getByRole('link', { name: 'Lagre' }))

    await vi.waitFor(() => {
      expect(posts).toEqual([
        {
          firstName: 'Kristin',
          lastName: 'Nordmann',
          birthYear: 1985,
          gender: 'MALE',
          version: 3,
        },
      ])
    })
  })

  it('cannot save until something has changed or when a required field is empty', async () => {
    stubApi()
    const user = await openProfile()

    await openEditPage(user)
    const save = screen.getByRole('link', { name: 'Lagre' })
    expect(save).toHaveClass('disabled')

    const firstName = screen.getByDisplayValue('Kari')
    await user.type(firstName, 'x')
    expect(save).not.toHaveClass('disabled')

    await user.clear(firstName)
    expect(save).toHaveClass('disabled')
  })

  it('blocks saving an invalid birth year', async () => {
    stubApi()
    const user = await openProfile()

    await openEditPage(user)
    const year = screen.getByDisplayValue('1985')
    await user.clear(year)
    await user.type(year, '1800')

    expect(screen.getByRole('link', { name: 'Lagre' })).toHaveClass('disabled')
  })

  it('opens a dialog when saving is forbidden', async () => {
    stubApi({ update: () => new Response(null, { status: 403 }) })
    const user = await openProfile()

    await openEditPage(user)
    await user.type(screen.getByDisplayValue('Kari'), 'x')
    await user.click(screen.getByRole('link', { name: 'Lagre' }))

    expect(await screen.findByText('Du har ikke tilgang til appen.')).toBeInTheDocument()
    // Only the alert: no second copy of the text inline.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    // Framework7 queues dialogs behind an open one, so close it for the tests that follow.
    await user.click(screen.getByText('OK'))
  })

  it('resets the form to the latest profile when it changed elsewhere', async () => {
    let latest = profile
    stubApi({
      me: () => Response.json(latest),
      update: () => {
        latest = { ...profile, firstName: 'Kristin', version: 4 }
        return Response.json({ code: 'VERSION_MISMATCH', message: 'x' }, { status: 412 })
      },
    })
    const user = await openProfile()

    await openEditPage(user)
    await user.type(screen.getByDisplayValue('Kari'), 'x')
    await user.click(screen.getByRole('link', { name: 'Lagre' }))

    expect(await screen.findByText(/Profilen ble endret et annet sted/)).toBeInTheDocument()
    expect(screen.getByDisplayValue('Kristin')).toBeInTheDocument()
  })

  it('can save again after the latest profile could not be fetched for lack of access', async () => {
    let conflicted = false
    stubApi({
      me: () =>
        conflicted
          ? Response.json({ code: 'FORBIDDEN', message: 'x' }, { status: 403 })
          : Response.json(profile),
      update: () => {
        conflicted = true
        return Response.json({ code: 'VERSION_MISMATCH', message: 'x' }, { status: 412 })
      },
    })
    const user = await openProfile()

    await openEditPage(user)
    await user.type(screen.getByDisplayValue('Kari'), 'x')
    await user.click(screen.getByRole('link', { name: 'Lagre' }))
    await user.click(await screen.findByText('OK', {}, { timeout: 3000 }))

    await vi.waitFor(() => {
      expect(screen.getByRole('link', { name: 'Lagre' })).not.toHaveClass('disabled')
    })
  })

  it('shows an inline message when saving fails', async () => {
    stubApi({ update: () => new Response(null, { status: 500 }) })
    const user = await openProfile()

    await openEditPage(user)
    await user.type(screen.getByDisplayValue('Kari'), 'x')
    await user.click(screen.getByRole('link', { name: 'Lagre' }))

    expect(await screen.findByText('Kunne ikke lagre profilen.')).toBeInTheDocument()
  })

  it('reloads the page when the session expires while saving', async () => {
    const fetchMock = stubApi()
    const user = await openProfile()

    await openEditPage(user)
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) =>
      Promise.resolve(
        init?.method === 'PUT'
          ? new Response(null, { status: 401 })
          : Response.json(
              typeof input === 'string' && input.startsWith('/api/reservations?')
                ? reservationList()
                : profile,
            ),
      ),
    )
    await user.type(screen.getByDisplayValue('Kari'), 'x')
    await user.click(screen.getByRole('link', { name: 'Lagre' }))

    await vi.waitFor(() => {
      expect(reloadForLogin).toHaveBeenCalled()
    })
    expect(screen.queryByText(/Økten din/)).not.toBeInTheDocument()
  })
})
