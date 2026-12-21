import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { resetInvalidations } from '@/shared/lib/invalidation.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { notification } from '@/test/notification.ts'

type Role = 'ADMIN' | 'FAMILY_USER' | 'GUEST_USER'

interface Server {
  /** The notification the server has; a PUT changes it, as the real server does. */
  notification: AppNotification
  /** What GET answers instead of the notification (a failure), while it returns one. */
  getAnswer?: () => Response | Promise<Response> | undefined
  /** What PUT answers instead of applying the change (a failure), while it returns one. */
  putAnswer?: (body: { version: number; read: boolean }, calls: number) => Response | undefined
}

// Answers the API calls of the app: the role, and one notification (id 42) that behaves like the
// real one (a PUT with the right version changes it, a wrong one gives 412).
function stubApi(server: Server, role: Role = 'FAMILY_USER') {
  let puts = 0
  const putBodies: { version: number; read: boolean }[] = []
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : ''
    if (url === '/api/me') return Promise.resolve(Response.json({ id: 'g1', role }))
    if (url === '/api/notifications/42') {
      if (init?.method === 'PUT') {
        const body = JSON.parse(init.body as string) as { version: number; read: boolean }
        putBodies.push(body)
        const failure = server.putAnswer?.(body, ++puts)
        if (failure) return Promise.resolve(failure)
        if (body.version !== server.notification.version) {
          return Promise.resolve(Response.json({ code: 'VERSION_MISMATCH' }, { status: 412 }))
        }
        server.notification = {
          ...server.notification,
          readTime: body.read ? '2026-12-20T09:00:00Z' : null,
          version: server.notification.version + 1,
        }
        return Promise.resolve(Response.json(server.notification))
      }
      return Promise.resolve(server.getAnswer?.() ?? Response.json(server.notification))
    }
    // Home and Kalender are mounted too; their data is not the subject.
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, putBodies, server }
}

const unread = (overrides: Partial<AppNotification> = {}) =>
  notification({ id: 42, readTime: null, version: 1, ...overrides })
const read = (overrides: Partial<AppNotification> = {}) =>
  notification({ id: 42, readTime: '2026-12-20T09:00:00Z', version: 2, ...overrides })

// The notification page only: Home and Kalender are mounted too and have alerts and links of
// their own.
const page = () => {
  const element = document.querySelector<HTMLElement>('.page[data-name="notification"]')
  if (!element) throw new Error('The notification page is not open')
  return within(element)
}

async function openNotification(path = '/varsler/42/') {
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
    f7.views.get('#view-home').router.navigate(path)
  })
}

describe('NotificationDetailPage', () => {
  afterEach(() => {
    resetProfileStore()
    resetFailureFeedback()
    resetInvalidations()
    window.history.replaceState(null, '', '/')
  })

  it('shows the summary and the facts of a problem, and marks it read once when it is opened', async () => {
    const { putBodies } = stubApi({
      notification: unread({
        code: 'SENSOR_FETCH_FAILED',
        severity: 'ERROR',
        occurrenceCount: 3,
        firstOccurredTime: '2026-12-04T08:32:00Z',
        lastOccurredTime: '2026-12-04T09:10:00Z',
      }),
    })
    await openNotification()

    expect(
      await page().findByText('Kunne ikke hente data fra inn-/utsjekkssensoren'),
    ).toBeInTheDocument()
    expect(page().getByText('Sensorer, åpen feil')).toBeInTheDocument()
    expect(page().getByRole('img', { name: 'Feil' })).toHaveClass('notification-severity-ERROR')
    // The facts: the count and both times; what the summary already says is not repeated.
    expect(page().getByText('Forekomster')).toBeInTheDocument()
    // All rows sit in one list (Framework7 draws the card around a `ul`, never around loose items).
    expect(page().getByText('Forekomster').closest('ul')).toBe(
      page().getByText('Siste gang').closest('ul'),
    )
    expect(page().getByText('3')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 09:32')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 10:10')).toBeInTheDocument()
    for (const label of ['Status', 'Antall ganger', 'Feiltype', 'Løst', 'Tidspunkt']) {
      expect(page().queryByText(label)).not.toBeInTheDocument()
    }
    // Opening marked it read: with the version that was read, once; the button can undo it.
    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
    expect(putBodies).toEqual([{ version: 1, read: true }])
  })

  it('keeps the technical details folded until they are opened, with the full message inside', async () => {
    const user = userEvent.setup()
    stubApi({
      notification: unread({
        causeType: 'JlrRequestException',
        message: 'Henting av kjøreturer feilet: JLR journeys request failed: status=404',
      }),
    })
    await openNotification()

    expect(await page().findByText('Tekniske detaljer')).toBeInTheDocument()
    expect(page().getByText('JlrRequestException')).toHaveClass('accordion-card-subtitle')
    const item = () => page().getByText('Tekniske detaljer').closest('.accordion-item')
    expect(item()).not.toHaveClass('accordion-item-opened')
    // The message is the content of the card, under its label, and the cause is not repeated there.
    const content = item()?.querySelector<HTMLElement>('.accordion-item-content')
    expect(content).toHaveTextContent('Feilmelding')
    expect(content).toHaveTextContent(
      'Henting av kjøreturer feilet: JLR journeys request failed: status=404',
    )
    expect(content).not.toHaveTextContent('JlrRequestException')

    await user.click(page().getByText('Tekniske detaljer'))

    expect(item()).toHaveClass('accordion-item-opened')
  })

  it('leaves out the line under "Tekniske detaljer" when there is no exception type', async () => {
    stubApi({ notification: unread({ causeType: null }) })
    await openNotification()

    expect(await page().findByText('Tekniske detaljer')).toBeInTheDocument()
    expect(document.querySelector('.accordion-card-subtitle')).toBeNull()
  })

  it('shows a problem that happened once with one time, and when a resolved one was resolved', async () => {
    stubApi({
      notification: read({
        status: 'RESOLVED',
        occurrenceCount: 1,
        lastOccurredTime: '2026-12-04T09:10:00Z',
        resolvedTime: '2026-12-04T10:00:00Z',
      }),
    })
    await openNotification()

    expect(await page().findByText('Sensorer, løst')).toBeInTheDocument()
    // The icon keeps its severity and turns gray.
    expect(page().getByRole('img', { name: 'Advarsel' })).toHaveClass(
      'notification-severity-resolved',
    )
    expect(page().getByText('Tidspunkt')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 10:10')).toBeInTheDocument()
    expect(page().getByText('Løst')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 11:00')).toBeInTheDocument()
    for (const label of ['Forekomster', 'Første gang', 'Siste gang']) {
      expect(page().queryByText(label)).not.toBeInTheDocument()
    }
  })

  it('shows an unknown technical code with its message once, and a folded detail only with a cause', async () => {
    stubApi({
      notification: unread({
        code: 'SOMETHING_NEW' as AppNotification['code'],
        message: 'Noe nytt gikk galt',
        severity: 'ERROR',
        causeType: null,
      }),
    })
    await openNotification()

    expect(await screen.findAllByText('Noe nytt gikk galt')).toHaveLength(1)
    expect(page().getByText('Åpen feil')).toBeInTheDocument()
    expect(page().queryByText('Tekniske detaljer')).not.toBeInTheDocument()
  })

  it('shows a link in a technical message as plain text', async () => {
    stubApi({
      notification: unread({
        message: 'Feilet mot https://example.com/api',
        causeType: 'JlrRequestException',
      }),
    })
    await openNotification()

    expect(await page().findByText(/Feilet mot https:\/\/example.com\/api/)).toBeInTheDocument()
    expect(page().queryByRole('link', { name: /example\.com/ })).not.toBeInTheDocument()
  })

  it('shows no "Løst" row for a resolved problem without a resolved time', async () => {
    stubApi({
      notification: read({ status: 'RESOLVED', resolvedTime: null, occurrenceCount: 1 }),
    })
    await openNotification()

    expect(await page().findByText('Tidspunkt')).toBeInTheDocument()
    expect(page().queryByText('Løst')).not.toBeInTheDocument()
  })

  it('shows a message to people with its message and one time, and no technical details', async () => {
    stubApi({
      notification: unread({
        category: 'FUNCTIONAL',
        code: 'SKI_RIDE_STATS_NEW',
        severity: 'INFO',
        message: 'Ny skistatistikk er tilgjengelig for 20. desember',
        lastOccurredTime: '2026-12-04T09:10:00Z',
      }),
    })
    await openNotification()

    expect(await page().findByText('Ny skistatistikk')).toBeInTheDocument()
    // Only the part of the system: a message is never an open problem.
    expect(page().getByText('Skistatistikk')).toBeInTheDocument()
    expect(page().getByRole('img', { name: 'Info' })).toHaveClass('notification-severity-INFO')
    expect(
      page().getByText('Ny skistatistikk er tilgjengelig for 20. desember'),
    ).toBeInTheDocument()
    expect(page().getByText('Tidspunkt')).toBeInTheDocument()
    expect(page().queryByText('Forekomster')).not.toBeInTheDocument()
    expect(page().queryByText('Tekniske detaljer')).not.toBeInTheDocument()
  })

  it('shows the message once for a message with a code it does not know', async () => {
    stubApi({
      notification: unread({
        category: 'FUNCTIONAL',
        code: 'SOMETHING_NEW' as AppNotification['code'],
        severity: 'INFO',
        message: 'Noe nytt har skjedd',
      }),
    })
    await openNotification()

    expect(await screen.findAllByText('Noe nytt har skjedd')).toHaveLength(1)
  })

  it('keeps the approval message with its link in the summary, not in the technical details', async () => {
    stubApi({
      notification: unread({
        code: 'JLR_APPROVAL_REQUIRED',
        message: 'Godkjenn innloggingen på https://example.com/approve med koden AB12.',
      }),
    })
    await openNotification()

    const link = await page().findByRole('link', { name: 'https://example.com/approve' })
    expect(link).toHaveAttribute('href', 'https://example.com/approve')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(page().getByText(/med koden AB12\./)).toBeInTheDocument()
    expect(page().queryByText('Tekniske detaljer')).not.toBeInTheDocument()
  })

  it('does not mark a notification that is already read, and lets the user flip it both ways', async () => {
    const user = userEvent.setup()
    const { putBodies } = stubApi({ notification: read() })
    await openNotification()

    await user.click(await page().findByRole('link', { name: 'Marker som ulest' }))
    await user.click(await page().findByRole('link', { name: 'Marker som lest' }))

    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
    // The taps, with the version of the answer before; no automatic mark in between.
    expect(putBodies).toEqual([
      { version: 2, read: false },
      { version: 3, read: true },
    ])
  })

  it('shows a skeleton of the page while the notification loads, then the page', async () => {
    // Every request waits (StrictMode and invalidations may ask more than once).
    const waiting: ((response: Response) => void)[] = []
    const { server } = stubApi({
      notification: read(),
      getAnswer: () =>
        new Promise<Response>((resolve) => {
          waiting.push(resolve)
        }),
    })
    await openNotification()

    expect(await page().findByRole('status')).toHaveTextContent('Laster')
    expect(document.querySelector('.page[data-name="notification"] .skeleton-text')).not.toBeNull()
    expect(page().queryByRole('link', { name: /Marker som/ })).not.toBeInTheDocument()

    for (const answer of waiting) answer(Response.json(server.notification))

    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
    expect(page().queryByRole('status')).not.toBeInTheDocument()
    expect(document.querySelector('.page[data-name="notification"] .skeleton-text')).toBeNull()
  })

  it('says the notification is gone for a 404, and has no toggle', async () => {
    stubApi({
      notification: read(),
      getAnswer: () => Response.json({ code: 'NOT_FOUND' }, { status: 404 }),
    })
    await openNotification()

    expect(await page().findByText('Varselet finnes ikke lenger')).toBeInTheDocument()
    expect(page().queryByRole('link', { name: /Marker som/ })).not.toBeInTheDocument()
  })

  it('says it is gone for a route that is not a number, without asking the API', async () => {
    const { fetchMock } = stubApi({ notification: read() })
    await openNotification('/varsler/abc/')

    expect(await page().findByText('Varselet finnes ikke lenger')).toBeInTheDocument()
    // The bell on Home asks for the count; nothing asks for the notification "abc".
    const asked = fetchMock.mock.calls.filter(
      ([url]) => typeof url === 'string' && url.startsWith('/api/notifications/abc'),
    )
    expect(asked).toHaveLength(0)
  })

  it('shows an error with a retry when loading fails', async () => {
    const user = userEvent.setup()
    const api = stubApi({
      notification: read(),
      getAnswer: () => new Response(null, { status: 500 }),
    })
    await openNotification()

    expect(await page().findByText('Kunne ikke hente varselet.')).toBeInTheDocument()
    api.server.getAnswer = undefined
    await user.click(page().getByRole('link', { name: 'Prøv igjen' }))

    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
  })

  it('stays quiet when the automatic mark fails, and the button can try again', async () => {
    const user = userEvent.setup()
    const { putBodies, server } = stubApi({
      notification: unread(),
      putAnswer: (_body, calls) => (calls === 1 ? new Response(null, { status: 500 }) : undefined),
    })
    await openNotification()

    const button = await page().findByRole('link', { name: 'Marker som lest' })
    await waitFor(() => {
      expect(putBodies).toHaveLength(1)
    })
    // Let the failed answer be handled before looking for a message that would show it.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(page().queryByRole('alert')).not.toBeInTheDocument()
    expect(page().queryByText('Kunne ikke oppdatere varselet. Prøv igjen.')).not.toBeInTheDocument()
    expect(server.notification.readTime).toBeNull()

    await user.click(button)

    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
  })

  it('shows an inline message when a tap on the button fails, and keeps the state', async () => {
    const user = userEvent.setup()
    stubApi({
      notification: read(),
      putAnswer: () => new Response(null, { status: 500 }),
    })
    await openNotification()

    await user.click(await page().findByRole('link', { name: 'Marker som ulest' }))

    expect(
      await page().findByText('Kunne ikke oppdatere varselet. Prøv igjen.'),
    ).toBeInTheDocument()
    expect(page().getByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
  })

  it('applies the wanted state again with the new version after a 412', async () => {
    // Someone else changed the read state (version 1 to 7) after the page read it.
    const api = stubApi({ notification: unread({ version: 1 }) })
    api.server.putAnswer = (_body, calls) => {
      if (calls !== 1) return undefined
      api.server.notification = unread({ version: 7 })
      return Response.json({ code: 'VERSION_MISMATCH' }, { status: 412 })
    }
    await openNotification()

    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
    expect(api.putBodies).toEqual([
      { version: 1, read: true },
      { version: 7, read: true },
    ])
  })

  it('leaves a 403 on a tap to the shared no-access alert, without an inline message', async () => {
    const user = userEvent.setup()
    stubApi({
      notification: read(),
      putAnswer: () => Response.json({ code: 'X' }, { status: 403 }),
    })
    await openNotification()

    await user.click(await page().findByRole('link', { name: 'Marker som ulest' }))

    expect(await screen.findByText('Du har ikke tilgang til appen.')).toBeInTheDocument()
    expect(page().queryByText('Kunne ikke oppdatere varselet. Prøv igjen.')).not.toBeInTheDocument()
  })

  it('goes back from the gone state with the back button', async () => {
    const user = userEvent.setup()
    stubApi({
      notification: read(),
      getAnswer: () => Response.json({ code: 'NOT_FOUND' }, { status: 404 }),
    })
    await openNotification()

    // The button in the page (the navbar's back link has the same name, in the navbar).
    const button = await page().findByText('Tilbake', { selector: '.page-content a' })
    await user.click(button)

    await waitFor(() => {
      expect(document.querySelector('.page[data-name="notification"]')).toBeNull()
    })
  })

  it('fetches the notification again on pull-to-refresh', async () => {
    const { fetchMock } = stubApi({ notification: read() })
    await openNotification()
    await page().findByRole('link', { name: 'Marker som ulest' })
    const gets = () =>
      fetchMock.mock.calls.filter(
        ([url, init]) => url === '/api/notifications/42' && init?.method !== 'PUT',
      ).length
    const before = gets()
    const done = vi.fn()

    await act(async () => {
      const content = document.querySelector('.page[data-name="notification"] .page-content')
      f7.emit('ptrRefresh', content, done)
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(gets()).toBeGreaterThan(before)
    })
    expect(done).toHaveBeenCalled()
  })

  it('says it is gone when the notification disappears while marking', async () => {
    stubApi({
      notification: unread(),
      putAnswer: () => Response.json({ code: 'NOT_FOUND' }, { status: 404 }),
    })
    await openNotification()

    expect(await page().findByText('Varselet finnes ikke lenger')).toBeInTheDocument()
  })
})
