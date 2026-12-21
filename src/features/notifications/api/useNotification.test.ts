import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNotification } from '@/features/notifications/api/useNotification.ts'
import {
  notifyNotificationsChanged,
  useOnNotificationsChanged,
} from '@/features/notifications/events/notifications-changed.ts'
import { handleCommonFailure, handleLoadFailure } from '@/shared/ui/failure-feedback.ts'
import { notification } from '@/test/notification.ts'

// The real handlers need a Framework7 app (dialogs, toasts); the tests only care whether they run.
vi.mock('@/shared/ui/failure-feedback.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/failure-feedback.ts')>()),
  handleLoadFailure: vi.fn(() => 'error' as const),
  handleCommonFailure: vi.fn(() => false),
}))

const fetchMock = vi.fn()

interface Call {
  method: string
  body?: { version: number; read: boolean }
  resolve: (response: Response) => void
}

// Holds every request until the test answers it, so the test decides the order of the answers.
function stubWithResolvers() {
  const calls: Call[] = []
  fetchMock.mockImplementation(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        calls.push({
          method: init?.method ?? 'GET',
          body: init?.body ? (JSON.parse(init.body as string) as Call['body']) : undefined,
          resolve,
        })
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return calls
}

const unread = (version = 1) => notification({ id: 5, readTime: null, version })
const read = (version = 2) => notification({ id: 5, readTime: '2026-12-20T09:00:00Z', version })

// Answers a held request and lets everything that follows (reading the body, the state updates)
// finish, so a check right after it does not pass only because the answer was not handled yet.
const answer = async (call: Call | undefined, response: Response) => {
  await act(async () => {
    call?.resolve(response)
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

const puts = (calls: Call[]) => calls.filter((item) => item.method === 'PUT')
const gets = (calls: Call[]) => calls.filter((item) => item.method === 'GET')

describe('useNotification', () => {
  afterEach(() => {
    fetchMock.mockReset()
    vi.mocked(handleLoadFailure).mockClear()
    vi.mocked(handleCommonFailure).mockClear()
    vi.mocked(handleCommonFailure).mockReturnValue(false)
  })

  it('marks it read once when it is opened, and not again after the reload that follows', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5), { wrapper: StrictMode })
    // StrictMode asks twice; only the last answer counts.
    await waitFor(() => {
      expect(gets(calls).length).toBeGreaterThanOrEqual(1)
    })
    for (const call of gets(calls)) await answer(call, Response.json(unread()))
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(1)
    })
    expect(puts(calls)[0]?.body).toEqual({ version: 1, read: true })

    // The PUT notifies, which fetches again: wait for that very request, answer it with the read
    // notification, and check that nothing is sent again.
    const getsBefore = gets(calls).length
    await answer(puts(calls)[0], Response.json(read()))
    await waitFor(() => {
      expect(gets(calls)).toHaveLength(getsBefore + 1)
    })
    // Someone marked it unread elsewhere meanwhile (a higher version): that answer is applied, and
    // it does not start a second automatic mark.
    await answer(gets(calls).at(-1), Response.json(unread(5)))

    expect(result.current.state).toMatchObject({ notification: { version: 5, readTime: null } })
    expect(puts(calls)).toHaveLength(1)
  })

  it('does not mark it again after the user made it unread, and uses the new version for the next tap', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json(read(2)))

    let toggled: Promise<void> | undefined
    act(() => {
      toggled = result.current.toggleRead()
    })
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(1)
    })
    const put = calls.find((item) => item.method === 'PUT')
    expect(put?.body).toEqual({ version: 2, read: false })
    await answer(put, Response.json(unread(3)))
    await act(async () => {
      await toggled
    })
    // The reload after the PUT answers with a newer unread version: applied, and still no
    // automatic mark.
    const reload = gets(calls).at(-1)
    await answer(reload, Response.json(unread(4)))

    expect(result.current.state).toMatchObject({ notification: { version: 4 } })
    expect(puts(calls)).toHaveLength(1)
    // The next tap sends the version of the last answer.
    act(() => {
      void result.current.toggleRead()
    })
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(2)
    })
    expect(puts(calls)[1]?.body).toEqual({
      version: 4,
      read: true,
    })
  })

  it('ignores an older answer that arrives after a newer one', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })

    act(() => {
      notifyNotificationsChanged()
    })
    await waitFor(() => {
      expect(calls).toHaveLength(2)
    })
    await answer(calls[1], Response.json(read(9)))
    expect(result.current.state).toMatchObject({ notification: { version: 9 } })
    // The older answer arrives last, is handled, and changes nothing.
    await answer(calls[0], Response.json(read(1)))

    expect(result.current.state).toMatchObject({
      status: 'ready',
      notification: { version: 9 },
    })
  })

  it('drops an answer and its failure handling after the page is gone', async () => {
    const calls = stubWithResolvers()
    const { unmount } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })

    unmount()
    await answer(calls[0], new Response(null, { status: 500 }))

    expect(handleLoadFailure).not.toHaveBeenCalled()
  })

  it('says it is gone for a 404, tells the list, and does not fetch again because of that', async () => {
    const calls = stubWithResolvers()
    const onChanged = vi.fn()
    const { result } = renderHook(() => {
      useOnNotificationsChanged(onChanged)
      return useNotification(5)
    })
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })

    await answer(calls[0], Response.json({ code: 'NOT_FOUND' }, { status: 404 }))

    expect(result.current.state).toEqual({ status: 'notFound' })
    expect(onChanged).toHaveBeenCalledTimes(1)
    // No loop: the change it caused did not make it fetch the gone notification again.
    expect(calls).toHaveLength(1)
  })

  it('leaves the common failures of a tap to the shared handling and shows no inline failure', async () => {
    const calls = stubWithResolvers()
    vi.mocked(handleCommonFailure).mockReturnValue(true)
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json(read(2)))

    act(() => {
      void result.current.toggleRead()
    })
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(1)
    })
    await answer(
      calls.find((item) => item.method === 'PUT'),
      Response.json({ code: 'X' }, { status: 403 }),
    )

    await waitFor(() => {
      expect(handleCommonFailure).toHaveBeenCalledTimes(1)
    })
    expect(result.current.markFailed).toBe(false)
  })

  it('clears the failure of a tap on the next tap', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json(read(2)))

    act(() => {
      void result.current.toggleRead()
    })
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(1)
    })
    await answer(
      calls.find((item) => item.method === 'PUT'),
      new Response(null, { status: 500 }),
    )
    await waitFor(() => {
      expect(result.current.markFailed).toBe(true)
    })

    act(() => {
      void result.current.toggleRead()
    })

    await waitFor(() => {
      expect(result.current.markFailed).toBe(false)
    })
  })

  it('says it is gone also under StrictMode, with one signal to the list', async () => {
    const calls = stubWithResolvers()
    const onChanged = vi.fn()
    const { result } = renderHook(
      () => {
        useOnNotificationsChanged(onChanged)
        return useNotification(5)
      },
      { wrapper: StrictMode },
    )
    await waitFor(() => {
      expect(gets(calls).length).toBeGreaterThanOrEqual(1)
    })

    for (const call of gets(calls)) {
      await answer(call, Response.json({ code: 'NOT_FOUND' }, { status: 404 }))
    }

    expect(result.current.state).toEqual({ status: 'notFound' })
    // The request of the first (dropped) effect run did not signal; the last one did, once.
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('follows changes again once a reload finds it, and fetches again on a refresh after a 404 without looping', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json({ code: 'NOT_FOUND' }, { status: 404 }))
    expect(result.current.state).toEqual({ status: 'notFound' })

    // A change signal does not fetch it again while it is gone.
    act(() => {
      notifyNotificationsChanged()
    })
    expect(calls).toHaveLength(1)

    // A pull-to-refresh does, and a 404 again signals the list once and does not loop.
    let refreshed: Promise<void> | undefined
    act(() => {
      refreshed = result.current.reload()
    })
    await waitFor(() => {
      expect(calls).toHaveLength(2)
    })
    await answer(calls[1], Response.json({ code: 'NOT_FOUND' }, { status: 404 }))
    await act(async () => {
      await refreshed
    })
    expect(calls).toHaveLength(2)

    // When the refresh finds it, changes are followed again.
    let found: Promise<void> | undefined
    act(() => {
      found = result.current.reload()
    })
    await waitFor(() => {
      expect(calls).toHaveLength(3)
    })
    await answer(calls[2], Response.json(read(4)))
    await act(async () => {
      await found
    })
    act(() => {
      notifyNotificationsChanged()
    })
    expect(gets(calls)).toHaveLength(4)
  })

  it('follows changes again after a failed refresh of a gone notification', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json({ code: 'NOT_FOUND' }, { status: 404 }))

    act(() => {
      void result.current.reload()
    })
    await waitFor(() => {
      expect(calls).toHaveLength(2)
    })
    await answer(calls[1], new Response(null, { status: 500 }))
    expect(result.current.state).toEqual({ status: 'error' })

    act(() => {
      notifyNotificationsChanged()
    })
    expect(calls).toHaveLength(3)
  })

  it('says it is gone and tells the list when a tap finds a 404, without fetching it again', async () => {
    const calls = stubWithResolvers()
    const onChanged = vi.fn()
    const { result } = renderHook(() => {
      useOnNotificationsChanged(onChanged)
      return useNotification(5)
    })
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json(read(2)))

    act(() => {
      void result.current.toggleRead()
    })
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(1)
    })
    await answer(puts(calls)[0], Response.json({ code: 'NOT_FOUND' }, { status: 404 }))

    expect(result.current.state).toEqual({ status: 'notFound' })
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect(gets(calls)).toHaveLength(1)
  })

  it('keeps the answer of a tap when a reload that started during it answers later', async () => {
    const calls = stubWithResolvers()
    const { result } = renderHook(() => useNotification(5))
    await waitFor(() => {
      expect(calls).toHaveLength(1)
    })
    await answer(calls[0], Response.json(read(2)))

    act(() => {
      void result.current.toggleRead()
    })
    await waitFor(() => {
      expect(puts(calls)).toHaveLength(1)
    })
    // A reload starts while the tap is on its way (a change from somewhere else).
    act(() => {
      notifyNotificationsChanged()
    })
    await waitFor(() => {
      expect(gets(calls)).toHaveLength(2)
    })
    await answer(puts(calls)[0], Response.json(unread(3)))
    // The older reload answers after the tap: it must not bring the old state back.
    await answer(gets(calls)[1], Response.json(read(2)))

    expect(result.current.state).toMatchObject({ notification: { version: 3, readTime: null } })
  })
})
