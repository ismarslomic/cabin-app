import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  setNotificationRead,
  setNotificationReadAgain,
} from '@/features/notifications/api/notifications-api.ts'
import { useOnNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { ApiRequestError } from '@/shared/lib/api-error.ts'
import { SessionExpiredError } from '@/shared/lib/http.ts'
import { notification } from '@/test/notification.ts'

const fetchMock = vi.fn()

// The JSON body of the n-th request.
function sentBody(call: number): unknown {
  const init = fetchMock.mock.calls[call]?.[1] as RequestInit | undefined
  return JSON.parse(init?.body as string)
}

// Counts the changes the app is told about while a call runs.
function watchChanges() {
  const onChanged = vi.fn()
  renderHook(() => {
    useOnNotificationsChanged(onChanged)
  })
  return onChanged
}

describe('notifications api', () => {
  afterEach(() => {
    fetchMock.mockReset()
  })

  it('reads every notification, or every unread one, up to the API maximum', async () => {
    // A new Response per call: a body can be read once.
    fetchMock.mockImplementation(() => Promise.resolve(Response.json([notification()])))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchNotifications('all')).resolves.toEqual([notification()])
    await fetchNotifications('unread')

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/notifications?limit=500')
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/notifications?read=false&limit=500')
  })

  it('puts the open technical problems and the unread messages together for the current filter', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        Response.json(
          url.includes('category=TECHNICAL')
            ? [notification({ id: 1 })]
            : [notification({ id: 2, category: 'FUNCTIONAL' })],
        ),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchNotifications('current')

    expect(result.map((item) => item.id)).toEqual([1, 2])
    expect(
      fetchMock.mock.calls
        .map((call) => call[0])
        .toSorted((a, b) => String(a).localeCompare(String(b))),
    ).toEqual([
      '/api/notifications?category=FUNCTIONAL&read=false&limit=500',
      '/api/notifications?category=TECHNICAL&status=OPEN&limit=500',
    ])
  })

  it('fails the current filter when one of its two requests fails', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('category=TECHNICAL')
          ? Response.json({ code: 'X', message: 'x' }, { status: 500 })
          : Response.json([]),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchNotifications('current')).rejects.toMatchObject({ status: 500 })
  })

  it('reads one notification by id', async () => {
    fetchMock.mockResolvedValue(Response.json(notification({ id: 42 })))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchNotification(42)).resolves.toMatchObject({ id: 42 })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/notifications/42')
  })

  it('reads the unread count as a number', async () => {
    fetchMock.mockResolvedValue(Response.json({ count: 3 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchUnreadCount()).resolves.toBe(3)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/notifications/unread-count')
  })

  it('throws the status of a failed read', async () => {
    fetchMock.mockResolvedValue(Response.json({ code: 'X', message: 'x' }, { status: 400 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchNotifications('all')).rejects.toMatchObject({
      name: 'ApiRequestError',
      status: 400,
    })
  })

  it('marks one notification as read with the version, returns it and tells the app', async () => {
    const updated = notification({ id: 7, version: 3, readTime: '2026-12-20T09:00:00Z' })
    fetchMock.mockResolvedValue(Response.json(updated))
    vi.stubGlobal('fetch', fetchMock)
    const onChanged = watchChanges()

    await expect(setNotificationRead(7, 2, true)).resolves.toEqual(updated)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/notifications/7')
    expect(init.method).toBe('PUT')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual({ version: 2, read: true })
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('marks all notifications as read without a body and tells the app', async () => {
    fetchMock.mockResolvedValue(Response.json({ count: 5 }))
    vi.stubGlobal('fetch', fetchMock)
    const onChanged = watchChanges()

    await expect(markAllNotificationsRead()).resolves.toBeUndefined()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/notifications/mark-all-read')
    expect(init.method).toBe('POST')
    expect(init.body).toBeUndefined()
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('does not tell the app when a change fails', async () => {
    const onChanged = watchChanges()
    vi.stubGlobal('fetch', fetchMock)

    fetchMock.mockResolvedValue(Response.json({ code: 'VERSION_MISMATCH' }, { status: 412 }))
    await expect(setNotificationRead(7, 1, true)).rejects.toMatchObject({ status: 412 })
    await expect(setNotificationRead(7, 1, true)).rejects.toBeInstanceOf(ApiRequestError)

    fetchMock.mockResolvedValue(new Response(null, { status: 500 }))
    await expect(markAllNotificationsRead()).rejects.toMatchObject({ status: 500 })

    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    await expect(markAllNotificationsRead()).rejects.toBeInstanceOf(SessionExpiredError)

    expect(onChanged).not.toHaveBeenCalled()
  })

  describe('setNotificationReadAgain', () => {
    const conflict = () => Response.json({ code: 'VERSION_MISMATCH' }, { status: 412 })

    it('marks the notification with the version it has', async () => {
      fetchMock.mockResolvedValue(Response.json(notification({ version: 2, readTime: 'x' })))
      vi.stubGlobal('fetch', fetchMock)

      await expect(
        setNotificationReadAgain(notification({ version: 1 }), true),
      ).resolves.toMatchObject({ version: 2 })

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(sentBody(0)).toEqual({
        version: 1,
        read: true,
      })
    })

    it('reads it again after a 412 and applies the wanted state with the new version', async () => {
      fetchMock
        .mockResolvedValueOnce(conflict())
        .mockResolvedValueOnce(Response.json(notification({ version: 5 })))
        .mockResolvedValueOnce(Response.json(notification({ version: 6, readTime: 'x' })))
      vi.stubGlobal('fetch', fetchMock)
      const onChanged = watchChanges()

      await expect(
        setNotificationReadAgain(notification({ version: 1 }), true),
      ).resolves.toMatchObject({ version: 6 })

      expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
        '/api/notifications/1',
        '/api/notifications/1',
        '/api/notifications/1',
      ])
      expect(sentBody(2)).toEqual({
        version: 5,
        read: true,
      })
      expect(onChanged).toHaveBeenCalledTimes(1)
    })

    it('does not send again when the notification already has the wanted state', async () => {
      const already = notification({ version: 5, readTime: '2026-12-20T09:00:00Z' })
      fetchMock.mockResolvedValueOnce(conflict()).mockResolvedValueOnce(Response.json(already))
      vi.stubGlobal('fetch', fetchMock)
      const onChanged = watchChanges()

      await expect(setNotificationReadAgain(notification(), true)).resolves.toEqual(already)

      expect(fetchMock).toHaveBeenCalledTimes(2)
      // The list and the badge still hear about the change made elsewhere.
      expect(onChanged).toHaveBeenCalledTimes(1)
    })

    it('throws a second 412, and any other failure at once', async () => {
      fetchMock
        .mockResolvedValueOnce(conflict())
        .mockResolvedValueOnce(Response.json(notification({ version: 5 })))
        .mockResolvedValueOnce(conflict())
      vi.stubGlobal('fetch', fetchMock)
      await expect(setNotificationReadAgain(notification(), true)).rejects.toMatchObject({
        status: 412,
      })

      fetchMock.mockReset()
      fetchMock.mockResolvedValue(new Response(null, { status: 404 }))
      await expect(setNotificationReadAgain(notification(), true)).rejects.toMatchObject({
        status: 404,
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })
})
