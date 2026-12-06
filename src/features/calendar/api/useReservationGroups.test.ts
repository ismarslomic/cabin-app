import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReservationGroups } from '@/features/calendar/api/useReservationGroups.ts'
import { notifyReservationsChanged } from '@/features/reservations/index.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'
import { reservationList } from '@/test/reservation-list.ts'

// The real handler needs a Framework7 app (dialogs, toasts); the tests only care whether it runs.
vi.mock('@/shared/ui/failure-feedback.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/failure-feedback.ts')>()),
  handleLoadFailure: vi.fn(() => 'error' as const),
}))

const fetchMock = vi.fn()

function answer(id: string) {
  return Response.json(reservationList({ next: [{ id }] }))
}

const december = { from: '2026-12-01', to: '2027-01-01' }
const january = { from: '2027-01-01', to: '2027-02-01' }

describe('useReservationGroups', () => {
  afterEach(() => {
    fetchMock.mockReset()
    vi.mocked(handleLoadFailure).mockClear()
  })

  it('asks for the window and returns the groups', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer('r1')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december))

    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/reservations?from=2026-12-01&to=2027-01-01',
      expect.anything(),
    )
    expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'r1' }] } })
  })

  it('asks for every reservation, without a query string, when there is no window', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer('all')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups())

    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/reservations', expect.anything())
  })

  it('shows loading for another window and then its reservations', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(answer(url.includes('from=2027-01-01') ? 'jan' : 'dec')),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ range }) => useReservationGroups(range), {
      initialProps: { range: december },
    })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })

    rerender({ range: january })
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state).toMatchObject({
        status: 'ready',
        groups: { nextReservations: [{ id: 'jan' }] },
      })
    })
  })

  it('ignores a late answer for a window that is no longer shown', async () => {
    let resolveDecember: (response: Response) => void = () => undefined
    fetchMock.mockImplementation((url: string) =>
      url.includes('from=2026-12-01')
        ? new Promise<Response>((resolve) => {
            resolveDecember = resolve
          })
        : Promise.resolve(answer('jan')),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ range }) => useReservationGroups(range), {
      initialProps: { range: december },
    })

    rerender({ range: january })
    await waitFor(() => {
      expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'jan' }] } })
    })
    await act(async () => {
      resolveDecember(answer('dec'))
      // Long enough for the response to be read and the answer to reach the hook.
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'jan' }] } })
  })

  it('reloads without showing loading', async () => {
    let calls = 0
    fetchMock.mockImplementation(() => Promise.resolve(answer(`r${++calls}`)))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december))
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    const statuses: string[] = []

    await act(async () => {
      const done = result.current.reload()
      statuses.push(result.current.state.status)
      await done
    })

    expect(statuses).toEqual(['ready'])
    expect(result.current.state).toMatchObject({
      groups: { nextReservations: [{ id: `r${calls}` }] },
    })
    expect(calls).toBeGreaterThanOrEqual(2)
  })

  it('is an error when the request fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december))

    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'error' })
    })
  })

  it('ends up ready with the right answer under StrictMode', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer('r1')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december), { wrapper: StrictMode })

    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'r1' }] } })
  })

  it('lets a reload win over an older request that is still running', async () => {
    const resolvers: ((response: Response) => void)[] = []
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolvers.push(resolve)
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december))
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })

    let reloaded = Promise.resolve()
    act(() => {
      reloaded = result.current.reload()
    })
    await waitFor(() => {
      expect(resolvers).toHaveLength(2)
    })
    await act(async () => {
      resolvers[1]?.(answer('new'))
      await reloaded
      resolvers[0]?.(answer('old'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'new' }] } })
  })

  it('does not fetch while disabled and reports loading', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer('r1')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december, false))

    await act(async () => {
      await result.current.reload()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current.state).toEqual({ status: 'loading' })
  })

  it('drops the data when disabled and fetches again when enabled', async () => {
    let calls = 0
    fetchMock.mockImplementation(() => Promise.resolve(answer(`r${++calls}`)))
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(
      ({ enabled }) => useReservationGroups(december, enabled),
      { initialProps: { enabled: true } },
    )
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })

    rerender({ enabled: false })
    expect(result.current.state).toEqual({ status: 'loading' })

    rerender({ enabled: true })
    // No flash of the answer from before it was disabled.
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state).toMatchObject({
        groups: { nextReservations: [{ id: 'r2' }] },
      })
    })
    expect(calls).toBe(2)
  })

  it('ignores an answer still in flight when it is disabled', async () => {
    let resolveRequest: (response: Response) => void = () => undefined
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveRequest = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(
      ({ enabled }) => useReservationGroups(december, enabled),
      { initialProps: { enabled: true } },
    )
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    rerender({ enabled: false })
    await act(async () => {
      resolveRequest(answer('late'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(result.current.state).toEqual({ status: 'loading' })
    // And it is not shown when it is turned on again, before the new answer arrives.
    rerender({ enabled: true })
    expect(result.current.state).toEqual({ status: 'loading' })
  })

  it('recovers with a reload after an error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockImplementation(() => Promise.resolve(answer('again')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useReservationGroups(december))
    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'error' })
    })

    await act(async () => {
      await result.current.reload()
    })

    expect(result.current.state).toMatchObject({
      status: 'ready',
      groups: { nextReservations: [{ id: 'again' }] },
    })
  })

  it('reloads the range now shown when an older reload function is called', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(answer(url.includes('from=2027-01-01') ? 'jan' : 'dec')),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ range }) => useReservationGroups(range), {
      initialProps: { range: december },
    })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    const oldReload = result.current.reload

    rerender({ range: january })
    await waitFor(() => {
      expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'jan' }] } })
    })
    await act(async () => {
      await oldReload()
    })

    expect(result.current.state).toMatchObject({
      status: 'ready',
      groups: { nextReservations: [{ id: 'jan' }] },
    })
  })

  it('keeps the same reload function between renders and while disabled', () => {
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(
      ({ enabled }) => useReservationGroups(december, enabled),
      { initialProps: { enabled: false } },
    )
    const first = result.current.reload

    rerender({ enabled: false })

    expect(result.current.reload).toBe(first)
  })

  describe('when reservations change elsewhere in the app', () => {
    it('fetches again without showing loading', async () => {
      let calls = 0
      fetchMock.mockImplementation(() => Promise.resolve(answer(`r${++calls}`)))
      vi.stubGlobal('fetch', fetchMock)
      const { result } = renderHook(() => useReservationGroups(december))
      await waitFor(() => {
        expect(result.current.state.status).toBe('ready')
      })
      const before = calls
      const statuses: string[] = []

      act(() => {
        notifyReservationsChanged()
        statuses.push(result.current.state.status)
      })

      await waitFor(() => {
        expect(result.current.state).toMatchObject({
          groups: { nextReservations: [{ id: `r${calls}` }] },
        })
      })
      expect(calls).toBe(before + 1)
      expect(statuses).toEqual(['ready'])
    })

    it('fetches nothing while disabled, but fresh data when it is turned on', async () => {
      let calls = 0
      fetchMock.mockImplementation(() => Promise.resolve(answer(`r${++calls}`)))
      vi.stubGlobal('fetch', fetchMock)
      const { result, rerender } = renderHook(
        ({ enabled }) => useReservationGroups(december, enabled),
        { initialProps: { enabled: false } },
      )

      await act(async () => {
        notifyReservationsChanged()
        await new Promise((resolve) => setTimeout(resolve, 20))
      })
      expect(fetchMock).not.toHaveBeenCalled()

      rerender({ enabled: true })
      await waitFor(() => {
        expect(result.current.state.status).toBe('ready')
      })
      expect(calls).toBe(1)
    })
  })

  describe('the failure handling', () => {
    it('runs once for the failure of the current request', async () => {
      fetchMock.mockResolvedValue(Response.json({ code: 'X' }, { status: 403 }))
      vi.stubGlobal('fetch', fetchMock)
      const { result } = renderHook(() => useReservationGroups(december))

      await waitFor(() => {
        expect(result.current.state).toEqual({ status: 'error' })
      })

      expect(handleLoadFailure).toHaveBeenCalledOnce()
    })

    it('does not run for a stale request that failed', async () => {
      const resolvers: ((response: Response) => void)[] = []
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolvers.push(resolve)
          }),
      )
      vi.stubGlobal('fetch', fetchMock)
      const { result } = renderHook(() => useReservationGroups(december))
      await waitFor(() => {
        expect(resolvers).toHaveLength(1)
      })
      let reloaded = Promise.resolve()
      act(() => {
        reloaded = result.current.reload()
      })
      await waitFor(() => {
        expect(resolvers).toHaveLength(2)
      })

      await act(async () => {
        resolvers[1]?.(answer('new'))
        await reloaded
        resolvers[0]?.(Response.json({ code: 'X' }, { status: 403 }))
        await new Promise((resolve) => setTimeout(resolve, 20))
      })

      expect(handleLoadFailure).not.toHaveBeenCalled()
      expect(result.current.state).toMatchObject({ groups: { nextReservations: [{ id: 'new' }] } })
    })
  })

  describe('reload', () => {
    it('works after the hook was disabled and enabled again', async () => {
      let calls = 0
      fetchMock.mockImplementation(() => Promise.resolve(answer(`r${++calls}`)))
      vi.stubGlobal('fetch', fetchMock)
      const { result, rerender } = renderHook(
        ({ enabled }) => useReservationGroups(december, enabled),
        { initialProps: { enabled: true } },
      )
      await waitFor(() => {
        expect(result.current.state.status).toBe('ready')
      })
      rerender({ enabled: false })
      rerender({ enabled: true })
      await waitFor(() => {
        expect(result.current.state.status).toBe('ready')
      })
      const before = calls

      await act(async () => {
        await result.current.reload()
      })

      expect(calls).toBe(before + 1)
      expect(result.current.state).toMatchObject({
        groups: { nextReservations: [{ id: `r${calls}` }] },
      })
    })

    it('shows the error when a reload fails, and handles that failure once', async () => {
      fetchMock.mockResolvedValueOnce(answer('first'))
      fetchMock.mockResolvedValueOnce(Response.json({ code: 'X' }, { status: 500 }))
      vi.stubGlobal('fetch', fetchMock)
      const { result } = renderHook(() => useReservationGroups(december))
      await waitFor(() => {
        expect(result.current.state.status).toBe('ready')
      })

      await act(async () => {
        await result.current.reload()
      })

      expect(result.current.state).toEqual({ status: 'error' })
      expect(handleLoadFailure).toHaveBeenCalledOnce()
    })

    it('reloads the new range, and the older request cannot win, after a range change', async () => {
      const resolvers: { url: string; resolve: (response: Response) => void }[] = []
      fetchMock.mockImplementation(
        (url: string) =>
          new Promise<Response>((resolve) => {
            resolvers.push({ url, resolve })
          }),
      )
      vi.stubGlobal('fetch', fetchMock)
      const { result, rerender } = renderHook(({ range }) => useReservationGroups(range), {
        initialProps: { range: december },
      })
      await waitFor(() => {
        expect(resolvers).toHaveLength(1)
      })
      rerender({ range: january })
      await waitFor(() => {
        expect(resolvers).toHaveLength(2)
      })

      let reloaded = Promise.resolve()
      act(() => {
        reloaded = result.current.reload()
      })
      await waitFor(() => {
        expect(resolvers).toHaveLength(3)
      })
      // The reload asks for the range now shown, and its answer is the newest.
      expect(resolvers[2]?.url).toContain('from=2027-01-01')
      await act(async () => {
        resolvers[2]?.resolve(answer('reloaded'))
        await reloaded
        resolvers[1]?.resolve(answer('older'))
        resolvers[0]?.resolve(answer('december'))
        await new Promise((resolve) => setTimeout(resolve, 20))
      })

      expect(result.current.state).toMatchObject({
        groups: { nextReservations: [{ id: 'reloaded' }] },
      })
    })
  })
})
