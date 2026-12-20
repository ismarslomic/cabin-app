import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  resetUnreadBadge,
  useKeepUnreadCountFresh,
  useUnreadBadge,
} from '@/features/notifications/api/unread-badge.ts'
import { notifyNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

// The real handler needs a Framework7 app (dialogs, toasts); the tests only care whether it runs.
vi.mock('@/shared/ui/failure-feedback.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/failure-feedback.ts')>()),
  handleLoadFailure: vi.fn(() => 'error' as const),
}))

const fetchMock = vi.fn()

function stubWithResolvers() {
  const resolvers: ((response: Response) => void)[] = []
  fetchMock.mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        resolvers.push(resolve)
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return resolvers
}

const answer = (count: number) => Response.json({ count })

// What the bell and Home do: one component keeps the count fresh, any may read it.
function useBadge(enabled: boolean) {
  useKeepUnreadCountFresh(enabled)
  return useUnreadBadge()
}

function setVisibility(state: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('unread badge', () => {
  afterEach(() => {
    fetchMock.mockReset()
    resetUnreadBadge()
    vi.mocked(handleLoadFailure).mockClear()
    vi.restoreAllMocks()
  })

  it('makes no request while it is not enabled, also not for a reload', async () => {
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useBadge(false))

    await act(async () => {
      await result.current.reload()
    })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current.count).toBeUndefined()
  })

  it('fetches the count once enabled, and again when notifications change', async () => {
    fetchMock.mockResolvedValueOnce(answer(3))
    fetchMock.mockResolvedValue(answer(2))
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ enabled }) => useBadge(enabled), {
      initialProps: { enabled: false },
      wrapper: StrictMode,
    })
    expect(result.current.count).toBeUndefined()

    rerender({ enabled: true })
    await waitFor(() => {
      expect(result.current.count).toBe(3)
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/notifications/unread-count')

    act(() => {
      notifyNotificationsChanged()
    })
    await waitFor(() => {
      expect(result.current.count).toBe(2)
    })
  })

  it('fetches again when the app comes back to the foreground, not when it is hidden', async () => {
    fetchMock.mockResolvedValueOnce(answer(1))
    fetchMock.mockResolvedValue(answer(4))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useBadge(true))
    await waitFor(() => {
      expect(result.current.count).toBe(1)
    })

    act(() => {
      setVisibility('hidden')
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    act(() => {
      setVisibility('visible')
    })
    await waitFor(() => {
      expect(result.current.count).toBe(4)
    })
  })

  it('lets another component read the count and reload it, with one shared number', async () => {
    fetchMock.mockResolvedValueOnce(answer(2))
    fetchMock.mockResolvedValue(answer(5))
    vi.stubGlobal('fetch', fetchMock)
    const bell = renderHook(() => useBadge(true))
    const home = renderHook(() => useUnreadBadge())
    await waitFor(() => {
      expect(home.result.current.count).toBe(2)
    })

    await act(async () => {
      await home.result.current.reload()
    })

    expect(bell.result.current.count).toBe(5)
    expect(home.result.current.count).toBe(5)
  })

  it('ignores an older answer that arrives after a newer one', async () => {
    const resolvers = stubWithResolvers()
    const { result } = renderHook(() => useBadge(true))
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })

    act(() => {
      notifyNotificationsChanged()
    })
    await waitFor(() => {
      expect(resolvers).toHaveLength(2)
    })
    await act(async () => {
      resolvers[1]?.(answer(7))
      await Promise.resolve()
    })
    await act(async () => {
      resolvers[0]?.(answer(1))
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(result.current.count).toBe(7)
    })
  })

  it('keeps the old number when a reload fails, and gives no toast of its own', async () => {
    fetchMock.mockResolvedValueOnce(answer(3))
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useBadge(true))
    await waitFor(() => {
      expect(result.current.count).toBe(3)
    })

    await act(async () => {
      await result.current.reload()
    })

    expect(result.current.count).toBe(3)
    // The failure goes through the shared handling only, which shows a toast for a network failure
    // only when asked (`networkToast`), and this request never asks.
    expect(handleLoadFailure).toHaveBeenCalledTimes(1)
    expect(vi.mocked(handleLoadFailure).mock.calls[0]).toHaveLength(1)
  })

  it('does not run the failure handling for a request that was replaced', async () => {
    const resolvers = stubWithResolvers()
    const { result } = renderHook(() => useBadge(true))
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })
    act(() => {
      notifyNotificationsChanged()
    })
    await waitFor(() => {
      expect(resolvers).toHaveLength(2)
    })

    await act(async () => {
      resolvers[1]?.(answer(2))
      await Promise.resolve()
    })
    await act(async () => {
      resolvers[0]?.(new Response(null, { status: 500 }))
      await Promise.resolve()
    })

    expect(handleLoadFailure).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(result.current.count).toBe(2)
    })
  })

  it('does not run the failure handling for a request that fails after the bell is gone', async () => {
    const resolvers = stubWithResolvers()
    const { unmount } = renderHook(() => useBadge(true))
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })
    unmount()

    await act(async () => {
      resolvers[0]?.(new Response(null, { status: 500 }))
      await Promise.resolve()
    })

    expect(handleLoadFailure).not.toHaveBeenCalled()
  })

  it('does not tell the readers again when the number is the same', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer(3)))
    vi.stubGlobal('fetch', fetchMock)
    let renders = 0
    const { result } = renderHook(() => {
      renders++
      return useBadge(true)
    })
    await waitFor(() => {
      expect(result.current.count).toBe(3)
    })
    const before = renders

    await act(async () => {
      await result.current.reload()
    })

    expect(renders).toBe(before)
  })

  it('forgets the number when the bell goes away', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer(4)))
    vi.stubGlobal('fetch', fetchMock)
    const bell = renderHook(() => useBadge(true))
    const home = renderHook(() => useUnreadBadge())
    await waitFor(() => {
      expect(home.result.current.count).toBe(4)
    })

    bell.unmount()

    await waitFor(() => {
      expect(home.result.current.count).toBeUndefined()
    })
  })

  it('drops an answer that comes after the bell is gone', async () => {
    const resolvers = stubWithResolvers()
    const { result, unmount } = renderHook(() => useBadge(true))
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })
    unmount()

    await act(async () => {
      resolvers[0]?.(answer(9))
      await Promise.resolve()
    })

    const read = renderHook(() => useUnreadBadge())
    expect(read.result.current.count).toBeUndefined()
    expect(result.current.count).toBeUndefined()
  })
})
