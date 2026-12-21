import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNotifications } from '@/features/notifications/api/useNotifications.ts'
import { notifyNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'
import { notification } from '@/test/notification.ts'

// The real handler needs a Framework7 app (dialogs, toasts); the tests only care whether it runs.
vi.mock('@/shared/ui/failure-feedback.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/failure-feedback.ts')>()),
  handleLoadFailure: vi.fn(() => 'error' as const),
}))

const fetchMock = vi.fn()

// Answers `/api/notifications...` from a queue of resolvers, so a test decides the answer order.
function stubWithResolvers() {
  const requests: { url: string; resolve: (response: Response) => void }[] = []
  fetchMock.mockImplementation(
    (url: string) =>
      new Promise<Response>((resolve) => {
        requests.push({ url, resolve })
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return requests
}

const ids = (result: { current: ReturnType<typeof useNotifications> }) =>
  result.current.state.status === 'ready'
    ? result.current.state.notifications.map((item) => item.id)
    : undefined

describe('useNotifications', () => {
  afterEach(() => {
    fetchMock.mockReset()
    vi.mocked(handleLoadFailure).mockClear()
  })

  it('loads the notifications and fetches again without loading when they change', async () => {
    let answer = [notification({ id: 1 })]
    fetchMock.mockImplementation(() => Promise.resolve(Response.json(answer)))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useNotifications('all'), { wrapper: StrictMode })
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(ids(result)).toEqual([1])
    })
    const statuses: string[] = []

    answer = [notification({ id: 2 }), notification({ id: 1 })]
    act(() => {
      notifyNotificationsChanged()
      statuses.push(result.current.state.status)
    })

    await waitFor(() => {
      expect(ids(result)).toEqual([2, 1])
    })
    expect(statuses).toEqual(['ready'])
  })

  it('asks for the unread ones and shows loading again when the filter changes', async () => {
    const requests = stubWithResolvers()
    const { result, rerender } = renderHook(({ filter }) => useNotifications(filter), {
      initialProps: { filter: 'all' as 'all' | 'unread' },
    })
    await waitFor(() => {
      expect(requests).toHaveLength(1)
    })
    expect(requests[0]?.url).toBe('/api/notifications?limit=500')
    await act(async () => {
      requests[0]?.resolve(Response.json([notification({ id: 1 })]))
      await Promise.resolve()
    })
    await waitFor(() => {
      expect(ids(result)).toEqual([1])
    })

    rerender({ filter: 'unread' })

    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(requests).toHaveLength(2)
    })
    expect(requests[1]?.url).toBe('/api/notifications?read=false&limit=500')
  })

  it('ignores the late answers of both requests of the current filter after the filter changes', async () => {
    const requests = stubWithResolvers()
    const { result, rerender } = renderHook(({ filter }) => useNotifications(filter), {
      initialProps: { filter: 'current' as 'current' | 'all' },
    })
    await waitFor(() => {
      expect(requests).toHaveLength(2)
    })
    rerender({ filter: 'all' })
    await waitFor(() => {
      expect(requests).toHaveLength(3)
    })

    await act(async () => {
      requests[2]?.resolve(Response.json([notification({ id: 3 })]))
      await Promise.resolve()
    })
    await act(async () => {
      requests[0]?.resolve(Response.json([notification({ id: 1 })]))
      requests[1]?.resolve(Response.json([notification({ id: 2 })]))
      // Reading both bodies takes more than one tick: let the late answers be processed.
      await new Promise((done) => setTimeout(done, 20))
    })

    await waitFor(() => {
      expect(ids(result)).toEqual([3])
    })
  })

  it('ignores an answer for a filter that is no longer shown', async () => {
    const requests = stubWithResolvers()
    const { result, rerender } = renderHook(({ filter }) => useNotifications(filter), {
      initialProps: { filter: 'all' as 'all' | 'unread' },
    })
    await waitFor(() => {
      expect(requests).toHaveLength(1)
    })
    rerender({ filter: 'unread' })
    await waitFor(() => {
      expect(requests).toHaveLength(2)
    })

    await act(async () => {
      requests[1]?.resolve(Response.json([notification({ id: 2 })]))
      await Promise.resolve()
    })
    await act(async () => {
      requests[0]?.resolve(Response.json([notification({ id: 1 })]))
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(ids(result)).toEqual([2])
    })
  })

  it('ignores an older answer that arrives after a newer one', async () => {
    const requests = stubWithResolvers()
    const { result } = renderHook(() => useNotifications('all'))
    await waitFor(() => {
      expect(requests).toHaveLength(1)
    })

    act(() => {
      notifyNotificationsChanged()
    })
    await waitFor(() => {
      expect(requests).toHaveLength(2)
    })
    await act(async () => {
      requests[1]?.resolve(Response.json([notification({ id: 2 })]))
      await Promise.resolve()
    })
    await act(async () => {
      requests[0]?.resolve(Response.json([notification({ id: 1 })]))
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(ids(result)).toEqual([2])
    })
  })

  it('shows the error state through the shared failure handling and recovers on reload', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }))
    fetchMock.mockResolvedValue(Response.json([notification({ id: 1 })]))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useNotifications('all'))

    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'error' })
    })
    expect(handleLoadFailure).toHaveBeenCalledTimes(1)

    await act(async () => {
      await result.current.reload()
    })

    expect(ids(result)).toEqual([1])
  })

  it('does not run the failure handling for an answer nobody waits for', async () => {
    const requests = stubWithResolvers()
    const { unmount } = renderHook(() => useNotifications('all'))
    await waitFor(() => {
      expect(requests).toHaveLength(1)
    })

    unmount()
    await act(async () => {
      requests[0]?.resolve(new Response(null, { status: 500 }))
      await Promise.resolve()
    })

    expect(handleLoadFailure).not.toHaveBeenCalled()
  })
})
