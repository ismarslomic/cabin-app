import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import { resetUnreadBadge } from '@/features/notifications/api/unread-badge.ts'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { resetInvalidations } from '@/shared/lib/invalidation.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'

interface Server {
  count: number
  me?: () => Response
}

function stubApi(server: Server) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : ''
      calls.push(url)
      if (url === '/api/me') {
        return Promise.resolve(server.me?.() ?? Response.json({ id: 'g1', role: 'FAMILY_USER' }))
      }
      if (url === '/api/notifications/unread-count') {
        return Promise.resolve(Response.json({ count: server.count }))
      }
      if (url.startsWith('/api/notifications')) return Promise.resolve(Response.json([]))
      return Promise.resolve(new Response(null, { status: 404 }))
    }),
  )
  return { calls }
}

async function openHome() {
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  await screen.findByRole('navigation', { name: 'Hovedmeny' })
}

describe('NotificationBell', () => {
  afterEach(() => {
    resetUnreadBadge()
    resetProfileStore()
    resetFailureFeedback()
    resetInvalidations()
    window.history.replaceState(null, '', '/')
  })

  it('shows the number of unread notifications, and opens the list', async () => {
    const user = userEvent.setup()
    stubApi({ count: 3 })
    await openHome()

    const bell = await screen.findByRole('link', { name: 'Varsler, 3 uleste' })
    expect(bell).toHaveAttribute('href', '/varsler/')
    expect(bell).toHaveTextContent('3')

    await user.click(bell)
    expect(await screen.findByRole('link', { name: 'Les alle' })).toBeInTheDocument()
  })

  it('has no badge when nothing is unread', async () => {
    const { calls } = stubApi({ count: 0 })
    await openHome()

    const bell = await screen.findByRole('link', { name: 'Varsler' })
    await waitFor(() => {
      expect(calls).toContain('/api/notifications/unread-count')
    })
    expect(bell).not.toHaveTextContent(/\d/)
  })

  it('writes 99+ above 99', async () => {
    stubApi({ count: 250 })
    await openHome()

    expect(await screen.findByRole('link', { name: 'Varsler, 250 uleste' })).toHaveTextContent(
      '99+',
    )
  })

  it('is not there, and asks nothing, when the profile could not be loaded', async () => {
    const { calls } = stubApi({ count: 3, me: () => new Response(null, { status: 500 }) })
    await openHome()

    await waitFor(() => {
      expect(calls).toContain('/api/me')
    })
    expect(screen.queryByRole('link', { name: /^Varsler/ })).not.toBeInTheDocument()
    expect(calls).not.toContain('/api/notifications/unread-count')
  })

  it('asks for the count again when Home is pulled down', async () => {
    const { calls } = stubApi({ count: 1 })
    await openHome()
    await screen.findByRole('link', { name: 'Varsler, 1 uleste' })
    const counts = () => calls.filter((url) => url === '/api/notifications/unread-count').length
    const before = counts()
    const done = vi.fn()

    await act(async () => {
      const content = document.querySelector('.page[data-name="home"] .page-content')
      f7.emit('ptrRefresh', content, done)
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(counts()).toBeGreaterThan(before)
    })
    expect(done).toHaveBeenCalled()
  })
})
