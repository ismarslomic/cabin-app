import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useMonthReservations } from '@/features/calendar/api/useMonthReservations.ts'
import { reservationList } from '@/test/reservation-list.ts'

const fetchMock = vi.fn()

function answer(id: string) {
  return Response.json(reservationList({ next: [{ id }] }))
}

describe('useMonthReservations', () => {
  afterEach(() => {
    fetchMock.mockReset()
  })

  it('asks for the window of the month and returns the groups', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer('r1')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useMonthReservations('2026-12-01'))

    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/reservations?from=2026-12-01&to=2027-01-01',
      expect.anything(),
    )
    expect(result.current.state).toMatchObject({
      groups: { nextReservations: [{ id: 'r1' }] },
    })
  })

  it('shows loading for another month and then its reservations', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(answer(url.includes('from=2027-01-01') ? 'jan' : 'dec')),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ month }) => useMonthReservations(month), {
      initialProps: { month: '2026-12-01' },
    })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })

    rerender({ month: '2027-01-01' })
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state).toMatchObject({
        status: 'ready',
        groups: { nextReservations: [{ id: 'jan' }] },
      })
    })
  })

  it('ignores a late answer for a month that is no longer shown', async () => {
    let resolveDecember: (response: Response) => void = () => undefined
    fetchMock.mockImplementation((url: string) =>
      url.includes('from=2026-12-01')
        ? new Promise<Response>((resolve) => {
            resolveDecember = resolve
          })
        : Promise.resolve(answer('jan')),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(({ month }) => useMonthReservations(month), {
      initialProps: { month: '2026-12-01' },
    })

    rerender({ month: '2027-01-01' })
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
    const { result } = renderHook(() => useMonthReservations('2026-12-01'))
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
    const { result } = renderHook(() => useMonthReservations('2026-12-01'))

    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'error' })
    })
  })

  it('ends up ready with the right answer under StrictMode', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer('r1')))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useMonthReservations('2026-12-01'), {
      wrapper: StrictMode,
    })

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
    const { result } = renderHook(() => useMonthReservations('2026-12-01'))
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

  it('does not fetch while disabled', async () => {
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useMonthReservations('2026-12-01', false))

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current.state).toEqual({ status: 'loading' })
  })
})
