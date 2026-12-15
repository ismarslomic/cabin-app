import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOnGuestsChanged } from '@/features/reservations/events/guests-changed.ts'
import { resetInvalidations } from '@/shared/lib/invalidation.ts'
import {
  createGuest,
  loadGuests,
  resetGuestsCache,
} from '@/features/reservations/api/guests-api.ts'

const fetchMock = vi.fn()

describe('guests api', () => {
  afterEach(() => {
    fetchMock.mockReset()
    resetGuestsCache()
  })

  it('loads the guests once per session', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json([{ id: 'ola' }])))
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadGuests()).resolves.toEqual([{ id: 'ola' }])
    await expect(loadGuests()).resolves.toEqual([{ id: 'ola' }])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/guests')
  })

  it('does not cache a failure', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ code: 'FORBIDDEN', message: 'x' }, { status: 403 }))
      .mockResolvedValueOnce(Response.json([{ id: 'ola' }]))
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadGuests()).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' })
    await expect(loadGuests()).resolves.toEqual([{ id: 'ola' }])
  })

  it('does not let a failed old load wipe the cache that was filled after a reset', async () => {
    let failOld: () => void = () => undefined
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            failOld = () => {
              resolve(new Response(null, { status: 500 }))
            }
          }),
      )
      .mockResolvedValue(Response.json([{ id: 'ola' }]))
    vi.stubGlobal('fetch', fetchMock)

    const old = loadGuests()
    resetGuestsCache()
    await expect(loadGuests()).resolves.toEqual([{ id: 'ola' }])
    failOld()
    await expect(old).rejects.toMatchObject({ status: 500 })
    await expect(loadGuests()).resolves.toEqual([{ id: 'ola' }])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('createGuest', () => {
  const request = {
    firstName: 'Nora',
    lastName: 'Hansen',
    birthYear: 1990,
    gender: 'FEMALE',
  } as const

  afterEach(() => {
    fetchMock.mockReset()
    resetGuestsCache()
    resetInvalidations()
  })

  it('posts the guest, returns it, forgets the cache and notifies', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([{ id: 'ola' }]))
      .mockResolvedValueOnce(Response.json({ id: 'nora_hansen' }, { status: 201 }))
      .mockResolvedValueOnce(Response.json([{ id: 'ola' }, { id: 'nora_hansen' }]))
    vi.stubGlobal('fetch', fetchMock)
    await loadGuests()
    const notified = vi.fn()
    const unsubscribe = renderHook(() => {
      useOnGuestsChanged(notified)
    })

    await expect(createGuest(request)).resolves.toEqual({ id: 'nora_hansen' })
    unsubscribe.rerender()

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(url).toBe('/api/guests')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual(request)
    expect(notified).toHaveBeenCalledTimes(1)
    await expect(loadGuests()).resolves.toHaveLength(2)
  })

  it.each([400, 409])('does not notify or forget the cache on a %i', async (status) => {
    fetchMock
      .mockResolvedValueOnce(Response.json([{ id: 'ola' }]))
      .mockResolvedValueOnce(Response.json({ code: 'EMAIL_IN_USE' }, { status }))
    vi.stubGlobal('fetch', fetchMock)
    await loadGuests()
    const notified = vi.fn()
    renderHook(() => {
      useOnGuestsChanged(notified)
    })

    await expect(createGuest(request)).rejects.toMatchObject({ status })

    expect(notified).not.toHaveBeenCalled()
    await loadGuests()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
