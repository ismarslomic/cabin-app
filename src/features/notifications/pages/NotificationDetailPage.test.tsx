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
  getAnswer?: () => Response | undefined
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

  it('shows the message once, without a title of its own, for a code it does not know', async () => {
    stubApi({
      notification: unread({
        code: 'SOMETHING_NEW' as AppNotification['code'],
        message: 'Noe nytt har skjedd',
      }),
    })
    await openNotification()

    expect(await screen.findAllByText('Noe nytt har skjedd')).toHaveLength(1)
  })

  it('shows the message and the facts, and marks an unread notification as read', async () => {
    const { putBodies } = stubApi({
      notification: unread({
        message: 'Kunne ikke hente sensordata',
        occurrenceCount: 3,
        firstOccurredTime: '2026-12-04T08:32:00Z',
        lastOccurredTime: '2026-12-04T09:10:00Z',
      }),
    })
    await openNotification()

    expect(await screen.findByText('Kunne ikke hente sensordata')).toBeInTheDocument()
    // The short title of the code stands above the message of the latest occurrence.
    expect(page().getByText('Kunne ikke hente data fra inn-/utsjekkssensoren')).toBeInTheDocument()
    expect(page().getByText('Åpen')).toBeInTheDocument()
    expect(page().getByText('3')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 09:32')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 10:10')).toBeInTheDocument()
    expect(page().queryByText('Løst tidspunkt')).not.toBeInTheDocument()
    // Opening marked it read: with the version that was read, once.
    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
    expect(putBodies).toEqual([{ version: 1, read: true }])
  })

  it('does not mark a notification that is already read, and lets the user flip it both ways', async () => {
    const user = userEvent.setup()
    const { putBodies } = stubApi({ notification: read() })
    await openNotification()

    await user.click(await page().findByRole('link', { name: 'Marker som ulest' }))
    await user.click(await page().findByRole('link', { name: 'Marker som lest' }))

    expect(await page().findByRole('link', { name: 'Marker som ulest' })).toBeInTheDocument()
    // The toggles, with the version of the answer before; no automatic mark in between.
    expect(putBodies).toEqual([
      { version: 2, read: false },
      { version: 3, read: true },
    ])
  })

  it('shows when it was resolved', async () => {
    stubApi({
      notification: read({ status: 'RESOLVED', resolvedTime: '2026-12-04T10:00:00Z' }),
    })
    await openNotification()

    expect(await page().findByText('Løst')).toBeInTheDocument()
    expect(page().getByText('Løst tidspunkt')).toBeInTheDocument()
    expect(page().getByText('fre 4. des. 11:00')).toBeInTheDocument()
  })

  it('shows the exception type to an admin only', async () => {
    stubApi({ notification: read({ causeType: 'JlrRequestException' }) }, 'ADMIN')
    await openNotification()

    expect(await page().findByText('Feiltype')).toBeInTheDocument()
    expect(page().getByText('JlrRequestException')).toBeInTheDocument()
  })

  it('does not show the exception type to a family user', async () => {
    stubApi({ notification: read({ causeType: 'JlrRequestException' }) })
    await openNotification()

    await page().findByText('Antall ganger')
    expect(page().queryByText('Feiltype')).not.toBeInTheDocument()
  })

  it('makes a link in the message tappable and leaves the rest as text', async () => {
    stubApi(
      {
        notification: read({
          message: 'Godkjenn innloggingen på https://example.com/approve med koden AB12.',
        }),
      },
      'ADMIN',
    )
    await openNotification()

    const link = await page().findByRole('link', { name: 'https://example.com/approve' })
    expect(link).toHaveAttribute('href', 'https://example.com/approve')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(page().getByText(/med koden AB12\./)).toBeInTheDocument()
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
    expect(page().queryByRole('alert')).not.toBeInTheDocument()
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
