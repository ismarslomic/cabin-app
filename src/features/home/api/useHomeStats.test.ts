import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useHomeStats } from '@/features/home/api/useHomeStats.ts'
import { notifyReservationsChanged } from '@/features/reservations/index.ts'
import { handleLoadFailure } from '@/shared/ui/failure-feedback.ts'

// The real handler needs a Framework7 app (dialogs, toasts); the tests only care whether it runs.
vi.mock('@/shared/ui/failure-feedback.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/failure-feedback.ts')>()),
  handleLoadFailure: vi.fn(() => 'error' as const),
}))

const fetchMock = vi.fn()

const live = (allTimeVisits: number) => ({
  isOccupied: false,
  allTimeVisits,
  allTimeNights: 0,
  allTimeUniqueGuests: 0,
  guestFunFacts: [],
  cabinFunFacts: [],
  nextVisitFunFacts: [],
})
const year = { year: 2026, visits: 1, totalNights: 2, totalDistanceKm: 3 }

// Answers `/api/stats` from a queue of resolvers, so a test decides the order of the answers.
function stubWithResolvers() {
  const resolvers: ((response: Response) => void)[] = []
  fetchMock.mockImplementation((url: string) =>
    url === '/api/stats'
      ? new Promise<Response>((resolve) => {
          resolvers.push(resolve)
        })
      : Promise.resolve(Response.json(year)),
  )
  vi.stubGlobal('fetch', fetchMock)
  return resolvers
}

const visits = (result: { current: ReturnType<typeof useHomeStats> }) =>
  result.current.state.status === 'ready' ? result.current.state.live.allTimeVisits : undefined

describe('useHomeStats', () => {
  afterEach(() => {
    fetchMock.mockReset()
    vi.mocked(handleLoadFailure).mockClear()
  })

  it('loads the stats, and fetches again without loading when reservations change', async () => {
    let visitsNow = 1
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(Response.json(url === '/api/stats' ? live(visitsNow) : year)),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useHomeStats(), { wrapper: StrictMode })
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(visits(result)).toBe(1)
    })
    const statuses: string[] = []

    visitsNow = 2
    act(() => {
      notifyReservationsChanged()
      statuses.push(result.current.state.status)
    })

    await waitFor(() => {
      expect(visits(result)).toBe(2)
    })
    expect(statuses).toEqual(['ready'])
  })

  it('keeps the newest answer when an older request answers last', async () => {
    const resolvers = stubWithResolvers()
    const { result } = renderHook(() => useHomeStats())
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })

    act(() => {
      notifyReservationsChanged()
    })
    await waitFor(() => {
      expect(resolvers).toHaveLength(2)
    })
    await act(async () => {
      resolvers[1]?.(Response.json(live(2)))
      await new Promise((resolve) => setTimeout(resolve, 20))
      resolvers[0]?.(Response.json(live(1)))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(visits(result)).toBe(2)
  })

  it('keeps the answer of the second mount when the first mount answers last (StrictMode)', async () => {
    const resolvers = stubWithResolvers()
    const { result } = renderHook(() => useHomeStats(), { wrapper: StrictMode })
    await waitFor(() => {
      expect(resolvers).toHaveLength(2)
    })

    await act(async () => {
      resolvers[1]?.(Response.json(live(2)))
      await new Promise((resolve) => setTimeout(resolve, 20))
      resolvers[0]?.(Response.json(live(1)))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(visits(result)).toBe(2)
  })

  it('handles the failure of the current request once', async () => {
    const resolvers = stubWithResolvers()
    const { result } = renderHook(() => useHomeStats())
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })

    await act(async () => {
      resolvers[0]?.(Response.json({ code: 'X' }, { status: 403 }))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(handleLoadFailure).toHaveBeenCalledOnce()
    expect(result.current.state).toEqual({ status: 'error' })
  })

  it('does not run the failure handling for a stale answer that failed', async () => {
    const resolvers = stubWithResolvers()
    const { result } = renderHook(() => useHomeStats())
    await waitFor(() => {
      expect(resolvers).toHaveLength(1)
    })
    act(() => {
      notifyReservationsChanged()
    })
    await waitFor(() => {
      expect(resolvers).toHaveLength(2)
    })

    await act(async () => {
      resolvers[1]?.(Response.json(live(2)))
      await new Promise((resolve) => setTimeout(resolve, 20))
      resolvers[0]?.(Response.json({ code: 'X' }, { status: 403 }))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(handleLoadFailure).not.toHaveBeenCalled()
    expect(visits(result)).toBe(2)
  })
})
