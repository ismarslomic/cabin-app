import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createReservation,
  deleteReservation,
  fetchReservations,
  getReservation,
  updateReservation,
} from '@/features/reservations/api/reservations-api.ts'
import { ApiRequestError } from '@/shared/lib/api-error.ts'
import { SessionExpiredError } from '@/shared/lib/http.ts'

const fetchMock = vi.fn()

const request = { startTime: '2026-12-04T15:00:00Z', endTime: '2026-12-06T12:00:00Z', guests: [] }

describe('reservations api', () => {
  afterEach(() => {
    fetchMock.mockReset()
  })

  it('reads reservations in a window', async () => {
    fetchMock.mockResolvedValue(Response.json([{ id: 'a' }]))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchReservations('2026-11-23', '2028-11-24')).resolves.toEqual([{ id: 'a' }])
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/reservations?from=2026-11-23&to=2028-11-24')
  })

  it('posts a reservation as JSON and does not need to read the answer', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 'new' }, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(createReservation(request)).resolves.toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/reservations')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual(request)
  })

  it('throws the status and ApiError code of a failed create', async () => {
    fetchMock.mockResolvedValue(Response.json({ code: 'OVERLAP', message: 'x' }, { status: 409 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(createReservation(request)).rejects.toMatchObject({
      name: 'ApiRequestError',
      status: 409,
      code: 'OVERLAP',
    })
  })

  it('throws without a code when the body is not an ApiError', async () => {
    fetchMock.mockResolvedValue(new Response('Bad Gateway', { status: 502 }))
    vi.stubGlobal('fetch', fetchMock)

    const error = await fetchReservations('2026-11-23', '2026-11-24').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ status: 502, code: undefined })
  })

  it('lets a SessionExpiredError through', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(createReservation(request)).rejects.toBeInstanceOf(SessionExpiredError)
  })

  it('reads one reservation and encodes an id that starts with an underscore', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: '_a/b', version: 3 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getReservation('_a/b')).resolves.toEqual({ id: '_a/b', version: 3 })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/reservations/_a%2Fb')
  })

  it('puts the update as JSON to the encoded id', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 'a' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateReservation('_a', { ...request, version: 2 })).resolves.toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/reservations/_a')
    expect(init.method).toBe('PUT')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual({ ...request, version: 2 })
  })

  it('deletes with the version as a query parameter', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteReservation('_a', 4)).resolves.toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/reservations/_a?version=4')
    expect(init.method).toBe('DELETE')
    expect(new Headers(init.headers).get('Accept')).toBe('application/json')
  })

  it.each([404, 412])('throws an ApiRequestError for %i', async (status) => {
    // A new Response per call: a body can be read once.
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({ code: 'X', message: 'x' }, { status })),
    )
    vi.stubGlobal('fetch', fetchMock)

    for (const call of [
      () => getReservation('a'),
      () => updateReservation('a', { ...request, version: 1 }),
      () => deleteReservation('a', 1),
    ]) {
      await expect(call()).rejects.toMatchObject({ name: 'ApiRequestError', status, code: 'X' })
    }
  })
})
