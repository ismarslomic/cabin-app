import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetVehicleTripsStore } from '@/features/driving/api/vehicle-trips-store.ts'
import { useVehicleTrips } from '@/features/driving/api/useVehicleTrips.ts'
import { notifyReservationsChanged } from '@/features/reservations/index.ts'
import { ApiRequestError } from '@/shared/lib/api-error.ts'
import { handleCommonFailure } from '@/shared/ui/failure-feedback.ts'
import { SessionExpiredError } from '@/shared/lib/http.ts'
import { vehicleTrips, visit } from '@/test/vehicle-trips.ts'

// The real handler needs a Framework7 app (dialogs, toasts); the tests only care whether it runs.
vi.mock('@/shared/ui/failure-feedback.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/ui/failure-feedback.ts')>()),
  handleCommonFailure: vi.fn(() => false),
}))

const fetchMock = vi.fn()

function answer(year: number, id = 'v1') {
  return Response.json(vehicleTrips(year, [visit({ id })]))
}

describe('useVehicleTrips', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.mocked(handleCommonFailure).mockClear()
    resetVehicleTripsStore()
  })

  it('loads the year', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer(2026)))
    const { result } = renderHook(() => useVehicleTrips(2026), { wrapper: StrictMode })

    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/reservations/vehicle-trips?year=2026')
  })

  it('shows loading again for another year and ignores a late answer for the old one', async () => {
    let answerFor2026 = (): void => undefined
    fetchMock.mockImplementation((url: string) =>
      url.endsWith('2026')
        ? new Promise<Response>((resolve) => {
            answerFor2026 = () => {
              resolve(answer(2026, 'late'))
            }
          })
        : Promise.resolve(answer(2025, 'v25')),
    )
    const { result, rerender } = renderHook(({ year }) => useVehicleTrips(year), {
      initialProps: { year: 2026 },
    })

    rerender({ year: 2025 })
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })
    await act(async () => {
      answerFor2026()
      await Promise.resolve()
    })

    expect(result.current.state).toMatchObject({
      status: 'ready',
      trips: { year: 2025, visits: [{ id: 'v25' }] },
    })
  })

  it('shows an error when the first load fails, and loads again on reload', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockImplementation(() => Promise.resolve(answer(2026)))
    const { result } = renderHook(() => useVehicleTrips(2026))

    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'error' })
    })
    expect(handleCommonFailure).toHaveBeenCalledOnce()
    // Nothing on show yet: the error screen tells it, so no toast.
    expect(handleCommonFailure).toHaveBeenCalledWith(expect.anything(), { networkToast: false })
    await act(async () => {
      await result.current.reload()
    })

    expect(result.current.state.status).toBe('ready')
  })

  it('keeps the answer on show when a reload fails', async () => {
    fetchMock.mockResolvedValueOnce(answer(2026))
    const { result } = renderHook(() => useVehicleTrips(2026))
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await act(async () => {
      await result.current.reload()
    })

    expect(result.current.state.status).toBe('ready')
    // The old answer stays, so the failure is told with a toast.
    expect(handleCommonFailure).toHaveBeenCalledWith(expect.anything(), { networkToast: true })
  })

  it('reloads silently when reservations change', async () => {
    fetchMock.mockResolvedValueOnce(answer(2026, 'old'))
    const { result } = renderHook(() => useVehicleTrips(2026))
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })

    fetchMock.mockResolvedValueOnce(answer(2026, 'new'))
    act(() => {
      notifyReservationsChanged()
    })

    // Never `loading` in between: the old answer stays until the new one replaces it.
    expect(result.current.state.status).toBe('ready')
    await waitFor(() => {
      expect(result.current.state).toMatchObject({ trips: { visits: [{ id: 'new' }] } })
    })
  })

  it('does not run failure handling for a stale answer', async () => {
    let fail = (): void => undefined
    fetchMock.mockImplementation((url: string) =>
      url.endsWith('2026')
        ? new Promise<Response>((_resolve, reject) => {
            fail = () => {
              reject(new TypeError('Failed to fetch'))
            }
          })
        : Promise.resolve(answer(2025)),
    )
    const { result, rerender } = renderHook(({ year }) => useVehicleTrips(year), {
      initialProps: { year: 2026 },
    })
    rerender({ year: 2025 })
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready')
    })

    await act(async () => {
      fail()
      await Promise.resolve()
    })

    expect(handleCommonFailure).not.toHaveBeenCalled()
  })

  it('keeps loading while the page reloads for the login, and shows an error when it cannot', async () => {
    fetchMock.mockRejectedValue(new SessionExpiredError())
    vi.mocked(handleCommonFailure).mockReturnValueOnce(true)
    const { result, unmount } = renderHook(() => useVehicleTrips(2026))
    await waitFor(() => {
      expect(handleCommonFailure).toHaveBeenCalledOnce()
    })
    // Handled by the reload: nothing to show or to mark.
    expect(result.current.state).toEqual({ status: 'loading' })
    unmount()

    // The loop guard held the reload back (the helper says not handled): the user gets the error.
    const second = renderHook(() => useVehicleTrips(2026))
    await waitFor(() => {
      expect(second.result.current.state).toEqual({ status: 'error' })
    })
  })

  it('shows an error after a no-access failure, so the user can retry', async () => {
    fetchMock.mockRejectedValue(new ApiRequestError(403))
    const { result } = renderHook(() => useVehicleTrips(2026))

    await waitFor(() => {
      expect(result.current.state).toEqual({ status: 'error' })
    })
    expect(handleCommonFailure).toHaveBeenCalledWith({ kind: 'forbidden' }, expect.anything())
  })
})
