import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import { resetUnreadBadge } from '@/features/notifications/api/unread-badge.ts'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { resetInvalidations } from '@/shared/lib/invalidation.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { notification } from '@/test/notification.ts'

interface Server {
  notifications: AppNotification[]
  unreadCount: number
  /** What the list answers instead of the notifications (a failure), while it returns one. */
  listAnswer?: () => Response | undefined
  /** What mark-all-read answers instead of applying it (a failure), while it returns one. */
  markAllAnswer?: () => Response | undefined
  /** What the profile answers instead of a role. */
  meAnswer?: () => Response | undefined
}

// Answers the API calls of the app like the real server: the list (with the filter of the
// query), the unread count and mark-all-read, which clears both.
function stubApi(server: Server) {
  const calls: string[] = []
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : ''
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    if (url === '/api/me') {
      return Promise.resolve(
        server.meAnswer?.() ?? Response.json({ id: 'g1', role: 'FAMILY_USER' }),
      )
    }
    if (url === '/api/notifications/unread-count') {
      return Promise.resolve(Response.json({ count: server.unreadCount }))
    }
    if (url === '/api/notifications/mark-all-read') {
      const failure = server.markAllAnswer?.()
      if (failure) return Promise.resolve(failure)
      const count = server.notifications.filter((item) => item.readTime === null).length
      server.notifications = server.notifications.map((item) => ({
        ...item,
        readTime: item.readTime ?? '2026-12-20T09:00:00Z',
      }))
      server.unreadCount = 0
      return Promise.resolve(Response.json({ count }))
    }
    if (url.startsWith('/api/notifications?') || url === '/api/notifications') {
      const failure = server.listAnswer?.()
      if (failure) return Promise.resolve(failure)
      const query = new URL(url, 'http://localhost').searchParams
      const matches = (item: AppNotification) =>
        (!query.has('category') || item.category === query.get('category')) &&
        (!query.has('status') || item.status === query.get('status')) &&
        (!query.has('read') || (item.readTime === null) === (query.get('read') === 'false'))
      return Promise.resolve(Response.json(server.notifications.filter(matches)))
    }
    const detail = /^\/api\/notifications\/(\d+)$/.exec(url)
    if (detail) {
      const found = server.notifications.find((item) => item.id === Number(detail[1]))
      return Promise.resolve(found ? Response.json(found) : new Response(null, { status: 404 }))
    }
    // Home and Kalender are mounted too; their data is not the subject.
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls }
}

// Today is 2026-12-20 in Oslo (noon).
const todayAt = (time: string) => `2026-12-20T${time}:00Z`
const yesterdayAt = (time: string) => `2026-12-19T${time}:00Z`

// The example of the design: 3 in Aktuelt, 3 in Uleste, 5 in Alle, and 2 on the badge.
const sample = (): Server => ({
  unreadCount: 2,
  notifications: [
    notification({
      id: 1,
      code: 'CALENDAR_PUSH_FAILED',
      severity: 'ERROR',
      occurrenceCount: 3,
      lastOccurredTime: todayAt('09:10'),
    }),
    notification({
      id: 2,
      code: 'SENSOR_FETCH_FAILED',
      severity: 'WARN',
      readTime: todayAt('09:30'),
      lastOccurredTime: todayAt('08:00'),
    }),
    notification({
      id: 3,
      category: 'FUNCTIONAL',
      code: 'SKI_RIDE_STATS_NEW',
      severity: 'INFO',
      lastOccurredTime: todayAt('09:45'),
    }),
    notification({
      id: 4,
      category: 'FUNCTIONAL',
      code: 'SKI_RIDE_STATS_NEW',
      severity: 'INFO',
      readTime: yesterdayAt('15:30'),
      lastOccurredTime: yesterdayAt('14:12'),
    }),
    notification({
      id: 5,
      code: 'JLR_REQUEST_FAILED',
      severity: 'WARN',
      status: 'RESOLVED',
      lastOccurredTime: yesterdayAt('15:00'),
      resolvedTime: yesterdayAt('17:05'),
    }),
  ],
})

async function openList() {
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  // jsdom has no CSS transitions, so a Framework7 page transition would never finish.
  ;(f7.views as unknown as { params: { animate: boolean } }[]).forEach((view) => {
    view.params.animate = false
  })
  await screen.findByRole('navigation', { name: 'Hovedmeny' })
  act(() => {
    f7.views.get('#view-home').router.navigate('/varsler/')
  })
}

// The list page only: Home and Kalender are mounted too and have links and alerts of their own.
const page = () => {
  const element = document.querySelector<HTMLElement>('.page[data-name="notifications"]')
  if (!element) throw new Error('The notifications page is not open')
  return within(element)
}

describe('NotificationsPage', () => {
  beforeEach(() => {
    // Only the date is faked: timers and promises run as usual.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-20T11:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    resetUnreadBadge()
    resetProfileStore()
    resetFailureFeedback()
    resetInvalidations()
    window.history.replaceState(null, '', '/')
  })

  const cards = () =>
    page()
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/varsler/'))
  const headings = () =>
    [...(document.querySelectorAll('.page[data-name="notifications"] .block-title') ?? [])].map(
      (element) => element.textContent,
    )

  it('shows what needs attention under Aktuelt: open problems and unread messages', async () => {
    stubApi(sample())
    await openList()

    expect(await page().findByText('Åpne problemer (2)')).toBeInTheDocument()
    expect(headings()).toEqual(['Åpne problemer (2)', 'Uleste meldinger (1)'])
    expect(cards().map((card) => card.getAttribute('href'))).toEqual([
      '/varsler/1/',
      '/varsler/2/',
      '/varsler/3/',
    ])
    expect(page().getByRole('link', { name: 'Aktuelt' })).toHaveClass('button-active')

    const unreadProblem = page().getByRole('link', { name: /Kalenderen er ikke oppdatert/ })
    // The wiring the card layout depends on: the chevron is centred by the item, the gap comes
    // from the shared card class.
    expect(unreadProblem.closest('li')).toHaveClass('chevron-center')
    expect(unreadProblem.closest('.list')).toHaveClass('state-card')
    expect(within(unreadProblem).getByText('3 forsøk, i dag 10:10')).toBeInTheDocument()
    expect(within(unreadProblem).getByRole('img', { name: 'Feil' })).toHaveClass(
      'notification-severity-ERROR',
    )
    expect(within(unreadProblem).getByRole('img', { name: 'Ulest' })).toBeInTheDocument()

    // A read problem stays while it is open, without the dot.
    const readProblem = page().getByRole('link', {
      name: /Kunne ikke hente data fra inn-\/utsjekkssensoren/,
    })
    expect(within(readProblem).getByRole('img', { name: 'Advarsel' })).toHaveClass(
      'notification-severity-WARN',
    )
    expect(within(readProblem).queryByRole('img', { name: 'Ulest' })).not.toBeInTheDocument()

    const message = page().getByRole('link', { name: /Ny skistatistikk/ })
    expect(within(message).getByRole('img', { name: 'Info' })).toHaveClass(
      'notification-severity-INFO',
    )
    expect(page().queryByText(/Løste problemer/)).not.toBeInTheDocument()
  })

  it('asks for the open technical problems and the unread messages under Aktuelt', async () => {
    const { calls } = stubApi(sample())
    await openList()
    await page().findByText('Åpne problemer (2)')

    expect(calls).toContain('GET /api/notifications?category=TECHNICAL&status=OPEN&limit=500')
    expect(calls).toContain('GET /api/notifications?category=FUNCTIONAL&read=false&limit=500')
  })

  it('shows every unread notification under Uleste, a resolved one grayed under the open ones', async () => {
    const user = userEvent.setup()
    const { calls } = stubApi(sample())
    await openList()
    await page().findByText('Åpne problemer (2)')

    await user.click(page().getByRole('link', { name: 'Uleste' }))

    await waitFor(() => {
      expect(calls).toContain('GET /api/notifications?read=false&limit=500')
    })
    await waitFor(() => {
      expect(headings()).toEqual(['Åpne problemer (1)', 'Meldinger (1)', 'Løste problemer (1)'])
    })
    expect(cards().map((card) => card.getAttribute('href'))).toEqual([
      '/varsler/1/',
      '/varsler/3/',
      '/varsler/5/',
    ])
    // The icon keeps its severity but turns gray; the dot is the same as for an open one.
    const resolved = page().getByRole('link', { name: /Henting fra JLR fungerer igjen/ })
    expect(within(resolved).getByRole('img', { name: 'Advarsel' })).toHaveClass(
      'notification-severity-resolved',
    )
    expect(within(resolved).getByRole('img', { name: 'Ulest' })).toBeInTheDocument()
    expect(within(resolved).getByText('Løst i går 18:05')).toBeInTheDocument()
  })

  it('shows all five under Alle, grouped by problem, message and resolved problem', async () => {
    const user = userEvent.setup()
    const { calls } = stubApi(sample())
    await openList()
    await page().findByText('Åpne problemer (2)')

    await user.click(page().getByRole('link', { name: 'Alle' }))

    await waitFor(() => {
      expect(calls).toContain('GET /api/notifications?limit=500')
    })
    await waitFor(() => {
      expect(cards()).toHaveLength(5)
    })
    expect(headings()).toEqual(['Åpne problemer (2)', 'Meldinger (2)', 'Løste problemer (1)'])
    // The read message is only here, and without the dot.
    const readMessage = cards().find((card) => card.getAttribute('href') === '/varsler/4/')
    expect(readMessage).toBeDefined()
    expect(within(readMessage as HTMLElement).queryByRole('img', { name: 'Ulest' })).toBeNull()
    expect(within(readMessage as HTMLElement).getByText('I går 15:12')).toBeInTheDocument()
  })

  it('shows an empty text per segment', async () => {
    const user = userEvent.setup()
    const server = sample()
    server.notifications = []
    stubApi(server)
    await openList()

    expect(await page().findByText('Ingen aktuelle varsler')).toBeInTheDocument()
    await user.click(page().getByRole('link', { name: 'Uleste' }))
    expect(await page().findByText('Ingen uleste varsler')).toBeInTheDocument()
    await user.click(page().getByRole('link', { name: 'Alle' }))
    expect(await page().findByText('Ingen varsler')).toBeInTheDocument()
  })

  it('opens the detail, and keeps the chosen segment when coming back', async () => {
    const user = userEvent.setup()
    stubApi(sample())
    await openList()
    await user.click(await page().findByRole('link', { name: 'Uleste' }))
    await user.click(await page().findByRole('link', { name: /Kalenderen er ikke oppdatert/ }))

    expect(await screen.findByRole('link', { name: 'Marker som lest' })).toBeInTheDocument()
    act(() => {
      f7.views.get('#view-home').router.back()
    })

    await waitFor(() => {
      expect(document.querySelector('.page[data-name="notification"]')).toBeNull()
    })
    expect(page().getByRole('link', { name: 'Uleste' })).toHaveClass('button-active')
  })

  it('marks everything read with "Les alle", then loads the list and the badge again', async () => {
    const user = userEvent.setup()
    const { calls } = stubApi(sample())
    await openList()
    await page().findByText('Åpne problemer (2)')
    const button = await waitFor(() => {
      const link = page().getByRole('link', { name: 'Les alle' })
      expect(link).not.toHaveClass('disabled')
      return link
    })

    const unreadCountCalls = () => calls.filter((call) => call.endsWith('/unread-count')).length
    const before = unreadCountCalls()

    await user.click(button)

    await waitFor(() => {
      expect(calls).toContain('POST /api/notifications/mark-all-read')
    })
    await waitFor(() => {
      expect(unreadCountCalls()).toBeGreaterThan(before)
    })
    // The list and the badge ask the API again; the badge does not use the answer of the POST.
    await waitFor(() => {
      expect(page().queryByRole('img', { name: 'Ulest' })).not.toBeInTheDocument()
    })
    // The unread message left Aktuelt; the open problems stay.
    expect(headings()).toEqual(['Åpne problemer (2)'])
    expect(page().getByRole('link', { name: 'Aktuelt' })).toHaveClass('button-active')
  })

  it('keeps "Les alle" enabled when only an unread resolved notification is left', async () => {
    // The badge does not count resolved ones, but they are unread and "Les alle" clears them.
    const server = sample()
    server.unreadCount = 0
    stubApi(server)
    await openList()
    await page().findByText('Åpne problemer (2)')

    expect(page().getByRole('link', { name: 'Les alle' })).not.toHaveClass('disabled')
  })

  it('shows a toast when "Les alle" fails, and no alert', async () => {
    const user = userEvent.setup()
    stubApi({ ...sample(), markAllAnswer: () => new Response(null, { status: 500 }) })
    await openList()
    await page().findByText('Åpne problemer (2)')
    const button = await waitFor(() => {
      const link = page().getByRole('link', { name: 'Les alle' })
      expect(link).not.toHaveClass('disabled')
      return link
    })

    await user.click(button)

    expect(
      await screen.findByText('Kunne ikke markere varslene som lest. Prøv igjen.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows an error with a retry when loading fails', async () => {
    const user = userEvent.setup()
    const server: Server = {
      ...sample(),
      listAnswer: () => new Response(null, { status: 500 }),
    }
    stubApi(server)
    await openList()

    expect(await page().findByText('Kunne ikke hente varslene.')).toBeInTheDocument()
    server.listAnswer = () => undefined
    await user.click(page().getByRole('link', { name: 'Prøv igjen' }))

    expect(await page().findByText('Åpne problemer (2)')).toBeInTheDocument()
  })

  it('fetches the list again on pull-to-refresh', async () => {
    const { calls } = stubApi(sample())
    await openList()
    await page().findByText('Åpne problemer (2)')
    const lists = () => calls.filter((call) => call.startsWith('GET /api/notifications?')).length
    const before = lists()
    const done = vi.fn()

    await act(async () => {
      const content = document.querySelector('.page[data-name="notifications"] .page-content')
      f7.emit('ptrRefresh', content, done)
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(lists()).toBeGreaterThan(before)
    })
    expect(done).toHaveBeenCalled()
  })
})
