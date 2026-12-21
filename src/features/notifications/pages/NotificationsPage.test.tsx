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
      const unreadOnly = url.includes('read=false&status=OPEN')
      return Promise.resolve(
        Response.json(
          unreadOnly
            ? server.notifications.filter(
                (item) => item.readTime === null && item.status === 'OPEN',
              )
            : server.notifications,
        ),
      )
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

const sample = (): Server => ({
  unreadCount: 2,
  notifications: [
    notification({
      id: 1,
      message: 'Kunne ikke hente sensordata',
      severity: 'ERROR',
      lastOccurredTime: todayAt('09:10'),
      occurrenceCount: 3,
    }),
    notification({
      id: 2,
      message: 'Kalenderen er ikke tilgjengelig',
      severity: 'WARN',
      status: 'RESOLVED',
      readTime: todayAt('09:30'),
      lastOccurredTime: todayAt('08:00'),
    }),
    notification({
      id: 3,
      message: 'Ny rekord i skiløyper',
      severity: 'INFO',
      status: 'RESOLVED',
      lastOccurredTime: yesterdayAt('15:00'),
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

  it('shows the notifications under the day they last happened', async () => {
    stubApi(sample())
    await openList()

    expect(await page().findByText('I dag')).toBeInTheDocument()
    expect(page().getByText('I går')).toBeInTheDocument()
    const first = page().getByRole('link', { name: /Kunne ikke hente sensordata/ })
    expect(first).toHaveAttribute('href', '/varsler/1/')
    expect(within(first).getByText('Ulest')).toBeInTheDocument()
    expect(within(first).getByText('10:10')).toBeInTheDocument()
    expect(within(first).getByText('3 ganger')).toBeInTheDocument()
    expect(within(first).queryByText('Løst')).not.toBeInTheDocument()

    const resolvedRead = page().getByRole('link', { name: /Kalenderen er ikke tilgjengelig/ })
    expect(within(resolvedRead).getByText('Løst')).toBeInTheDocument()
    expect(within(resolvedRead).queryByText('Ulest')).not.toBeInTheDocument()
    expect(within(resolvedRead).queryByText(/ganger/)).not.toBeInTheDocument()

    const both = page().getByRole('link', { name: /Ny rekord i skiløyper/ })
    expect(within(both).getByText('Ulest')).toBeInTheDocument()
    expect(within(both).getByText('Løst')).toBeInTheDocument()
  })

  it('shows only the unread open ones under Uleste, with an empty text when none', async () => {
    const user = userEvent.setup()
    const server = sample()
    const { calls } = stubApi(server)
    await openList()
    await page().findByText('I dag')

    await user.click(page().getByRole('link', { name: 'Uleste' }))

    await waitFor(() => {
      expect(calls).toContain('GET /api/notifications?read=false&status=OPEN')
    })
    expect(await page().findByRole('link', { name: /Kunne ikke hente sensordata/ })).toBeVisible()
    expect(page().queryByText(/Kalenderen er ikke tilgjengelig/)).not.toBeInTheDocument()
    expect(page().queryByText(/Ny rekord i skiløyper/)).not.toBeInTheDocument()

    server.notifications = []
    await user.click(page().getByRole('link', { name: 'Alle' }))
    expect(await page().findByText('Ingen varsler')).toBeInTheDocument()
    await user.click(page().getByRole('link', { name: 'Uleste' }))
    expect(await page().findByText('Ingen uleste varsler')).toBeInTheDocument()
  })

  it('opens the detail, and keeps the chosen segment when coming back', async () => {
    const user = userEvent.setup()
    stubApi(sample())
    await openList()
    await user.click(await page().findByRole('link', { name: 'Uleste' }))
    await user.click(await page().findByRole('link', { name: /Kunne ikke hente sensordata/ }))

    expect(await screen.findByText('Antall ganger')).toBeInTheDocument()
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
    await page().findByText('I dag')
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
      expect(page().queryByText('Ulest')).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(page().getByRole('link', { name: 'Les alle' })).toHaveClass('disabled')
    })
  })

  it('has "Les alle" disabled when nothing is unread', async () => {
    stubApi({ ...sample(), unreadCount: 0 })
    await openList()
    await page().findByText('I dag')

    await waitFor(() => {
      expect(page().getByRole('link', { name: 'Les alle' })).toHaveClass('disabled')
    })
  })

  it('shows a toast when "Les alle" fails, and no alert', async () => {
    const user = userEvent.setup()
    stubApi({ ...sample(), markAllAnswer: () => new Response(null, { status: 500 }) })
    await openList()
    await page().findByText('I dag')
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

    expect(await page().findByText('I dag')).toBeInTheDocument()
  })

  it('fetches the list again on pull-to-refresh', async () => {
    const { calls } = stubApi(sample())
    await openList()
    await page().findByText('I dag')
    const lists = () => calls.filter((call) => call === 'GET /api/notifications').length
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
