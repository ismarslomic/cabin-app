import { f7 } from 'framework7-react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { notifyGuestsChanged } from '@/features/reservations/events/guests-changed.ts'
import { resetGuestsCache } from '@/features/reservations/api/guests-api.ts'
import { useReservationFlowData } from '@/features/reservations/api/useReservationFlowData.ts'
import { resetInvalidations } from '@/shared/lib/invalidation.ts'
import { NETWORK_TEXT, resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { renderWithF7 } from '@/test/render-f7.tsx'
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
    resetInvalidations()
    resetFailureFeedback()
    vi.restoreAllMocks()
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

  describe('when a guest is registered', () => {
    const nora = { id: 'nora', firstName: 'Nora', lastName: 'Hansen', isFamily: false }

    // What `createGuest` does once the API said OK.
    function guestRegistered() {
      resetGuestsCache()
      act(() => {
        notifyGuestsChanged()
      })
    }

    // The guest list answers from `answers`, one per request; the rest as in `stub`.
    function stubGuestAnswers(answers: (() => Promise<Response>)[]) {
      stub()
      const rest = fetchMock.getMockImplementation() as (url: string) => Promise<Response>
      let next = 0
      fetchMock.mockImplementation((url: string) =>
        url === '/api/guests' ? (answers[next++] ?? answers[answers.length - 1])() : rest(url),
      )
    }

    it('loads the guests again without the loading state, and keeps the reservation', async () => {
      stubGuestAnswers([
        () => Promise.resolve(Response.json(guests)),
        () => Promise.resolve(Response.json([...guests, nora])),
      ])
      const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn(), '_r1'))
      await waitFor(() => {
        expect(result.current.data.status).toBe('ready')
      })
      const before = result.current.data

      guestRegistered()

      await waitFor(() => {
        expect(result.current.data).toMatchObject({ status: 'ready', guests: [guests[0], nora] })
      })
      expect(result.current.data).toMatchObject({
        reservation: (before as { reservation: unknown }).reservation,
      })
    })

    it('ignores a late answer that a newer request has overtaken', async () => {
      let answerFirst: (response: Response) => void = () => undefined
      stubGuestAnswers([
        () => Promise.resolve(Response.json(guests)),
        () =>
          new Promise<Response>((resolve) => {
            answerFirst = resolve
          }),
        () => Promise.resolve(Response.json([...guests, nora])),
      ])
      const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn()))
      await waitFor(() => {
        expect(result.current.data.status).toBe('ready')
      })

      guestRegistered()
      guestRegistered()
      await waitFor(() => {
        expect(result.current.data).toMatchObject({ guests: [guests[0], nora] })
      })
      await act(async () => {
        answerFirst(Response.json([]))
        await Promise.resolve()
      })

      expect(result.current.data).toMatchObject({ guests: [guests[0], nora] })
    })

    it('keeps the old list when the reload fails', async () => {
      stubGuestAnswers([
        () => Promise.resolve(Response.json(guests)),
        () => Promise.resolve(new Response(null, { status: 500 })),
      ])
      const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn()))
      await waitFor(() => {
        expect(result.current.data.status).toBe('ready')
      })

      guestRegistered()
      await waitFor(() => {
        expect(fetchMock.mock.calls.filter((call) => call[0] === '/api/guests')).toHaveLength(2)
      })

      expect(result.current.data).toMatchObject({ status: 'ready', guests })
    })

    it('runs the dismiss callback when the reload says there is no access', async () => {
      stubGuestAnswers([
        () => Promise.resolve(Response.json(guests)),
        () => Promise.resolve(new Response(null, { status: 403 })),
      ])
      renderWithF7(<span />)
      await waitFor(() => {
        expect(f7.dialog).toBeDefined()
      })
      // The alert calls back at once, as if the user had read it.
      const alert = vi.spyOn(f7.dialog, 'alert').mockImplementation(((
        _text: string,
        callback?: () => void,
      ) => {
        callback?.()
        return { on: vi.fn() }
      }) as never)
      const onForbiddenDismissed = vi.fn()
      const { result } = renderHook(() => useReservationFlowData(TODAY, onForbiddenDismissed))
      await waitFor(() => {
        expect(result.current.data.status).toBe('ready')
      })

      guestRegistered()

      await waitFor(() => {
        expect(onForbiddenDismissed).toHaveBeenCalledTimes(1)
      })
      expect(alert).toHaveBeenCalledTimes(1)
    })

    it('shows the network toast when the reload cannot reach the API', async () => {
      stubGuestAnswers([
        () => Promise.resolve(Response.json(guests)),
        () => Promise.reject(new TypeError('offline')),
      ])
      // The Framework7 app must be running before `f7.toast` exists.
      renderWithF7(<span />)
      await waitFor(() => {
        expect(f7.toast).toBeDefined()
      })
      const toast = vi.spyOn(f7.toast, 'create')
      const { result } = renderHook(() => useReservationFlowData(TODAY, vi.fn()))
      await waitFor(() => {
        expect(result.current.data.status).toBe('ready')
      })

      guestRegistered()

      await waitFor(() => {
        expect(toast).toHaveBeenCalledWith(expect.objectContaining({ text: NETWORK_TEXT }))
      })
      expect(result.current.data).toMatchObject({ status: 'ready', guests })
    })
  })
})
