import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CalendarPage from '@/features/calendar/pages/CalendarPage.tsx'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { resetGuestsCache } from '@/features/reservations/api/guests-api.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { renderWithF7 } from '@/test/render-f7.tsx'
import { reservationList } from '@/test/reservation-list.ts'

// The clock is fixed to Saturday 5 December 2026: the page opens on December.
const NOW = new Date('2026-12-05T12:00:00Z')

type Role = 'ADMIN' | 'FAMILY_USER' | 'GUEST_USER'

interface Dates {
  start: string
  end: string
}

/** A reservation as the list endpoint answers it; the server decides the state and the numbers. */
const reservation = (id: string, { start, end }: Dates, extra: object = {}) => ({
  id,
  startDate: start,
  endDate: end,
  startTime: `${start}T15:00:00Z`,
  endTime: `${end}T12:00:00Z`,
  remainingNights: 0,
  daysUntil: 0,
  reservationOrder: 40,
  reservationOrderInYear: 7,
  guests: [],
  ...extra,
})

const past = reservation('past', { start: '2026-12-01', end: '2026-12-02' })
const current = reservation(
  'current',
  { start: '2026-12-04', end: '2026-12-06' },
  { remainingNights: 1 },
)
const next = reservation('next', { start: '2026-12-10', end: '2026-12-12' }, { daysUntil: 5 })

const december = reservationList({ previous: [past], current: [current], next: [next] })

const editorGuests = [
  { id: 'g1', firstName: 'Kari', lastName: 'Test', isFamily: true },
  { id: 'g2', firstName: 'Ola', lastName: 'Test', isFamily: true },
]

// What the editor loads and sends for any reservation id.
const stored = (id: string) => ({
  id,
  version: 1,
  startTime: '2026-12-10T15:00:00Z',
  endTime: '2026-12-12T12:00:00Z',
  startDate: '2026-12-10',
  endDate: '2026-12-12',
  status: 'UPCOMING',
  guests: ['g1', 'g2'].map((guestId) => ({
    guestId,
    firstName: guestId === 'g1' ? 'Kari' : 'Ola',
    lastName: 'Test',
    stayStartDate: '2026-12-10',
    stayEndDate: '2026-12-12',
  })),
  createdTime: '2026-06-01T09:15:00Z',
  createdBy: 'g1',
})

interface Stub {
  role?: Role
  /** The answer for a month, by its window; December by default, an empty month otherwise. */
  month?: (from: string) => Promise<Response> | Response
  create?: () => Response
  del?: () => Response
}

// The URL of a month's list: the two editors also ask for the booked days with another window.
const monthCalls = (from: string) =>
  vi
    .mocked(fetch)
    .mock.calls.filter(
      (call) =>
        typeof call[0] === 'string' && call[0].startsWith(`/api/reservations?from=${from}&`),
    ).length

function stubApi({
  role = 'FAMILY_USER',
  month = (from) => Response.json(from === '2026-12-01' ? december : reservationList()),
  create = () => Response.json({ id: 'new' }, { status: 201 }),
  del = () => new Response(null, { status: 204 }),
}: Stub = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : ''
      const byId = /^\/api\/reservations\/([^/?]+)(\?.*)?$/.exec(url)
      if (url === '/api/me') return Promise.resolve(Response.json({ id: 'g1', role }))
      if (url === '/api/guests') return Promise.resolve(Response.json(editorGuests))
      if (url === '/api/reservations' && init?.method === 'POST') return Promise.resolve(create())
      if (byId?.[1] && init?.method === 'DELETE') return Promise.resolve(del())
      if (byId?.[1]) return Promise.resolve(Response.json(stored(byId[1])))
      const monthMatch = /^\/api\/reservations\?from=([\d-]+)&to=([\d-]+)$/.exec(url)
      // The booked days of the editors ask from another day than the first of a month.
      if (monthMatch?.[1]?.endsWith('-01')) return Promise.resolve(month(monthMatch[1]))
      if (url.startsWith('/api/reservations?'))
        return Promise.resolve(Response.json(reservationList()))
      return Promise.reject(new TypeError('Failed to fetch'))
    }),
  )
}

// Framework7 ends a month change on a `transitionend` event, which jsdom never fires.
async function endTransition(container: HTMLElement) {
  await act(async () => {
    container.querySelector('.calendar-months-wrapper')?.dispatchEvent(new Event('transitionend'))
    await Promise.resolve()
  })
}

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

const nextMonth = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.calendar-next-month-button') as HTMLElement

function renderPage() {
  const view = renderWithF7(<CalendarPage />)
  return { ...view, user: userEvent.setup() }
}

// The profile answer decides what a guest user may do: let it arrive before judging.
async function profileLoaded() {
  await waitFor(() => {
    expect(vi.mocked(fetch)).toHaveBeenCalledWith('/api/me', expect.anything())
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

const cardByTitle = (title: string) => screen.findByRole('link', { name: new RegExp(title) })

describe('CalendarPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  })

  afterEach(() => {
    vi.useRealTimers()
    resetProfileStore()
    resetGuestsCache()
    resetFailureFeedback()
    // A dialog or popup a test left open would keep the next one from opening.
    f7.dialog.close()
  })

  it('shows a card for the previous, the current and the next stay in their colors', async () => {
    stubApi()
    const { container } = renderPage()

    const previousCard = await cardByTitle('Tidligere besøk')
    const currentCard = await cardByTitle('Gjeldende besøk')
    const nextCard = await cardByTitle('Neste besøk')

    expect(previousCard.closest('.reservation-card')).toHaveClass('reservation-card-past')
    expect(currentCard.closest('.reservation-card')).toHaveClass('reservation-card-current')
    expect(nextCard.closest('.reservation-card')).toHaveClass('reservation-card-next')
    // Status lines come from the group and the server's numbers (and the order of the year).
    expect(within(previousCard).getByText('1 natt')).toBeInTheDocument()
    expect(within(currentCard).getByText('På hytta nå · 1 natt igjen')).toBeInTheDocument()
    expect(within(nextCard).getByText('Om 5 dager')).toBeInTheDocument()
    expect(within(nextCard).getByText('#7')).toBeInTheDocument()
    // Chronological by start date.
    const order = Array.from(container.querySelectorAll('.month-cards .reservation-card')).map(
      (card) => (card as HTMLElement).dataset.reservationId,
    )
    expect(order).toEqual(['past', 'current', 'next'])
    // The grid draws the stays in the same colors.
    expect(dayCell(container, '2026-12-11')).toHaveClass('cabin-day-next')
    expect(dayCell(container, '2026-12-05')).toHaveClass('cabin-day-current')
    expect(dayCell(container, '2026-12-01')).toHaveClass('cabin-day-past')
  })

  it('shows skeleton cards while the month loads, with the grid already there', async () => {
    stubApi({ month: () => new Promise<Response>(() => undefined) })
    const { container } = renderPage()

    await waitFor(() => {
      expect(monthValue(container)).toBe('desember')
    })
    expect(container.querySelectorAll('.month-cards .reservation-card')).toHaveLength(2)
    expect(container.querySelectorAll('.month-cards .skeleton-text').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /besøk/ })).not.toBeInTheDocument()
  })

  it('says so when the month has no stays', async () => {
    stubApi({ month: () => Response.json(reservationList()) })
    renderPage()

    expect(await screen.findByText('Ingen besøk i desember')).toBeInTheDocument()
  })

  it('shows an error with a retry, and the cards after a retry that works', async () => {
    let failing = true
    stubApi({
      month: () =>
        failing ? Response.json({ code: 'X' }, { status: 500 }) : Response.json(december),
    })
    const { user } = renderPage()

    expect(await screen.findByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    failing = false
    await user.click(screen.getByRole('link', { name: 'Prøv igjen' }))

    expect(await cardByTitle('Neste besøk')).toBeInTheDocument()
    expect(screen.queryByText('Kunne ikke hente besøkene.')).not.toBeInTheDocument()
  })

  it('keeps drawing the previous stays while another month loads', async () => {
    // A stay at the end of December is also seen on the dimmed days of January's grid.
    const lateDecember = reservation(
      'late',
      { start: '2026-12-29', end: '2026-12-31' },
      { daysUntil: 24 },
    )
    stubApi({
      month: (from) =>
        from === '2026-12-01'
          ? Response.json(reservationList({ next: [lateDecember] }))
          : new Promise<Response>(() => undefined),
    })
    const { container, user } = renderPage()
    await cardByTitle('Neste besøk')

    await user.click(nextMonth(container))
    await endTransition(container)

    await waitFor(() => {
      expect(monthValue(container)).toBe('januar')
    })
    expect(container.querySelectorAll('.month-cards .skeleton-text').length).toBeGreaterThan(0)
    expect(dayCell(container, '2026-12-30')).toHaveClass('cabin-day-next')
  })

  it('replaces the stays with the error when a month cannot be loaded', async () => {
    // A stay at the end of December is also seen on the dimmed days of January's grid.
    const lateDecember = reservation(
      'late',
      { start: '2026-12-29', end: '2026-12-31' },
      { daysUntil: 24 },
    )
    stubApi({
      month: (from) =>
        from === '2026-12-01'
          ? Response.json(reservationList({ next: [lateDecember] }))
          : Response.json({ code: 'X' }, { status: 500 }),
    })
    const { container, user } = renderPage()
    await cardByTitle('Neste besøk')

    await user.click(nextMonth(container))
    await endTransition(container)

    expect(await screen.findByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    await waitFor(() => {
      expect(dayCell(container, '2026-12-30')).not.toHaveClass('cabin-day-next')
    })
  })

  it('shows "I dag" only away from the current month, and goes back with it', async () => {
    stubApi()
    const { container, user } = renderPage()
    await cardByTitle('Neste besøk')
    expect(screen.queryByRole('link', { name: 'I dag' })).not.toBeInTheDocument()

    await user.click(nextMonth(container))
    await endTransition(container)
    const today = await screen.findByRole('link', { name: 'I dag' })
    expect(await screen.findByText('Ingen besøk i januar')).toBeInTheDocument()

    await user.click(today)
    await endTransition(container)

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'I dag' })).not.toBeInTheDocument()
    })
    expect(monthValue(container)).toBe('desember')
    expect(await cardByTitle('Neste besøk')).toBeInTheDocument()
  })

  describe('a tap on a day', () => {
    const scrollIntoView = vi.fn()

    beforeEach(() => {
      // jsdom has no scrollIntoView.
      Element.prototype.scrollIntoView = scrollIntoView
    })

    afterEach(() => {
      scrollIntoView.mockReset()
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
      document.querySelectorAll('.decoy-card').forEach((decoy) => {
        decoy.remove()
      })
    })

    it('scrolls to the card of the stay on that day', async () => {
      stubApi()
      const { container, user } = renderPage()
      await cardByTitle('Neste besøk')

      await user.click(dayCell(container, '2026-12-11'))

      expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth', block: 'start' })
      const card = scrollIntoView.mock.contexts[0] as HTMLElement
      expect(card.dataset.reservationId).toBe('next')
    })

    it('scrolls to the card of this page, not to one with the same id elsewhere', async () => {
      // The Home page can be mounted too and shows cards with the same reservation ids.
      const decoy = document.createElement('div')
      decoy.className = 'decoy-card'
      decoy.dataset.reservationId = 'next'
      document.body.prepend(decoy)
      stubApi()
      const { container, user } = renderPage()
      await cardByTitle('Neste besøk')

      await user.click(dayCell(container, '2026-12-11'))

      const card = scrollIntoView.mock.contexts[0] as HTMLElement
      expect(card).not.toBe(decoy)
      expect(card.closest('.month-cards')).not.toBeNull()
    })

    it('does nothing on a day without a stay', async () => {
      stubApi()
      const { container, user } = renderPage()
      await cardByTitle('Neste besøk')

      await user.click(dayCell(container, '2026-12-20'))

      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })

  describe('editing', () => {
    it('opens the editor from a card and fetches the month again after a delete', async () => {
      stubApi()
      const { user } = renderPage()
      await user.click(await cardByTitle('Neste besøk'))
      expect(
        await screen.findByText('Rediger reservasjon', {}, { timeout: 3000 }),
      ).toBeInTheDocument()
      expect(fetch).toHaveBeenCalledWith('/api/reservations/next', expect.anything())
      await screen.findByText('Gjester (2)')
      const before = monthCalls('2026-12-01')

      await user.click(screen.getByRole('link', { name: 'Slett reservasjon' }))
      await user.click(await screen.findByText('Slett'))

      await waitFor(() => {
        expect(monthCalls('2026-12-01')).toBeGreaterThan(before)
      })
    })

    it('fetches the month again after a save', async () => {
      stubApi()
      const { user } = renderPage()
      await user.click(await cardByTitle('Neste besøk'))
      await screen.findByText('Gjester (2)')
      const before = monthCalls('2026-12-01')

      const row = screen.getByText('Ola Test').closest('li') as HTMLElement
      await user.click(within(row).getByRole('link', { name: 'Fjern gjest' }))
      await user.click(screen.getByRole('link', { name: 'Lagre' }))

      await waitFor(() => {
        expect(monthCalls('2026-12-01')).toBeGreaterThan(before)
      })
    })

    it('does not fetch the month again when the editor is closed without a change', async () => {
      stubApi()
      const { user } = renderPage()
      await user.click(await cardByTitle('Neste besøk'))
      await screen.findByText('Gjester (2)')
      const before = monthCalls('2026-12-01')

      await user.click(screen.getByRole('link', { name: 'Avbryt' }))
      await waitFor(() => {
        expect(document.querySelector('.popup.modal-in')).toBeNull()
      })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20))
      })

      expect(monthCalls('2026-12-01')).toBe(before)
    })

    it('makes the cards plain text for a guest user', async () => {
      stubApi({ role: 'GUEST_USER' })
      renderPage()

      expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
      await profileLoaded()

      expect(screen.queryByRole('link', { name: /Neste besøk/ })).not.toBeInTheDocument()
    })
  })

  describe('the "+" button', () => {
    it('opens the new reservation popup and fetches the month again after one is created', async () => {
      stubApi()
      const { user } = renderPage()

      await user.click(await screen.findByRole('link', { name: 'Ny reservasjon' }))
      expect(await screen.findByText('Ny reservasjon', {}, { timeout: 3000 })).toBeInTheDocument()
      const before = monthCalls('2026-12-01')

      await user.click(await screen.findByRole('link', { name: 'Opprett' }, { timeout: 3000 }))

      await waitFor(() => {
        expect(monthCalls('2026-12-01')).toBeGreaterThan(before)
      })
    })

    it('is not there for a guest user', async () => {
      stubApi({ role: 'GUEST_USER' })
      renderPage()
      await screen.findByText('Neste besøk')
      await profileLoaded()

      expect(screen.queryByRole('link', { name: 'Ny reservasjon' })).not.toBeInTheDocument()
    })
  })

  it('shows a placeholder for Liste and År, and the month again for Måned', async () => {
    stubApi()
    const { container, user } = renderPage()
    await cardByTitle('Neste besøk')

    await user.click(screen.getByRole('link', { name: 'Liste' }))
    expect(await screen.findByText('Innhold kommer snart.')).toBeInTheDocument()
    expect(container.querySelector('.month-view')).toBeNull()

    await user.click(screen.getByRole('link', { name: 'År' }))
    expect(screen.getByText('Innhold kommer snart.')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Måned' }))
    expect(await cardByTitle('Neste besøk')).toBeInTheDocument()
    expect(container.querySelectorAll('.calendar')).toHaveLength(1)
  })
})
