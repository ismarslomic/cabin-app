import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetGuestsCache } from '@/features/reservations/api/guests-api.ts'
import { useReservationFlowData } from '@/features/reservations/api/useReservationFlowData.ts'
import { reservationList } from '@/test/reservation-list.ts'

const fetchMock = vi.fn()
const TODAY = '2026-11-23'

const edited = {
  id: '_r1',
  startTime: '2026-12-04T15:00:00Z',
  endTime: '2026-12-06T12:00:00Z',
  startDate: '2026-12-04',
}
const other = {
  id: 'r2',
  startTime: '2026-12-10T15:00:00Z',
  endTime: '2026-12-12T12:00:00Z',
  startDate: '2026-12-10',
}
const guests = [{ id: 'ola', firstName: 'Ola', lastName: 'Test', isFamily: true }]

interface Stub {
  byId?: () => Promise<Response>
  list?: () => Promise<Response>
}

function stub({
  byId = () => Promise.resolve(Response.json(edited)),
  list = () => Promise.resolve(Response.json(reservationList({ next: [edited, other] }))),
}: Stub = {}) {
  fetchMock.mockImplementation((url: string) => {
    if (url === '/api/reservations/_r1') return byId()
    if (url.startsWith('/api/reservations?')) return list()
    if (url === '/api/guests') return Promise.resolve(Response.json(guests))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
}

const listUrl = () =>
  fetchMock.mock.calls.map((call) => call[0] as string).find((url) => url.includes('?'))

describe('useReservationFlowData', () => {
  afterEach(() => {
    fetchMock.mockReset()
    resetGuestsCache()
  })

  it('loads the coming reservations and the guests from today without an id', async () => {
    stub()
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn()))

    await waitFor(() => {
      expect(result.current.data.status).toBe('ready')
    })
    expect(result.current.data).toEqual({
      status: 'ready',
      reservations: [edited, other],
      guests,
    })
    expect(listUrl()).toBe('/api/reservations?from=2026-11-23&to=2028-11-24')
  })

  it('loads the reservation by id and leaves it out of the booked days', async () => {
    stub()
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))

    await waitFor(() => {
      expect(result.current.data.status).toBe('ready')
    })
    expect(result.current.data).toEqual({
      status: 'ready',
      reservations: [other],
      guests,
      reservation: edited,
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/reservations/_r1', expect.anything())
    // It starts after today: the booked days start today.
    expect(listUrl()).toBe('/api/reservations?from=2026-11-23&to=2028-11-24')
  })

  it('starts the booked days at the first day of a reservation that began before today', async () => {
    const past = {
      ...edited,
      startTime: '2026-11-20T15:00:00Z',
      endTime: '2026-11-25T12:00:00Z',
      startDate: '2026-11-20',
    }
    stub({ byId: () => Promise.resolve(Response.json(past)) })
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))

    await waitFor(() => {
      expect(result.current.data.status).toBe('ready')
    })
    expect(listUrl()).toBe('/api/reservations?from=2026-11-20&to=2028-11-24')
  })

  it('says gone for a 404 on the reservation', async () => {
    stub({ byId: () => Promise.resolve(Response.json({ code: 'NOT_FOUND' }, { status: 404 })) })
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))

    await waitFor(() => {
      expect(result.current.data).toEqual({ status: 'gone' })
    })
  })

  it('gives an error, not gone, for a 404 on the list of reservations', async () => {
    stub({ list: () => Promise.resolve(Response.json({ code: 'NOT_FOUND' }, { status: 404 })) })
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))

    await waitFor(() => {
      expect(result.current.data.status).toBe('error')
    })
  })

  it('gives an error, not gone, for a 404 on the guests', async () => {
    stub()
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/api/guests'
          ? Response.json({ code: 'NOT_FOUND' }, { status: 404 })
          : Response.json(edited),
      ),
    )
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))

    await waitFor(() => {
      expect(result.current.data.status).toBe('error')
    })
  })

  it('gives an error for another failure and loads again on reload', async () => {
    stub({ byId: () => Promise.resolve(new Response(null, { status: 500 })) })
    const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))
    await waitFor(() => {
      expect(result.current.data.status).toBe('error')
    })

    stub()
    result.current.reload()

    await waitFor(() => {
      expect(result.current.data.status).toBe('ready')
    })
  })
})
