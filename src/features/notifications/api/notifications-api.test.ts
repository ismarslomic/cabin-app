import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  setNotificationRead,
} from '@/features/notifications/api/notifications-api.ts'
import { useOnNotificationsChanged } from '@/features/notifications/events/notifications-changed.ts'
import { ApiRequestError } from '@/shared/lib/api-error.ts'
import { SessionExpiredError } from '@/shared/lib/http.ts'
import { notification } from '@/test/notification.ts'

const fetchMock = vi.fn()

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

  it('reads every notification, or only the unread open ones', async () => {
    // A new Response per call: a body can be read once.
    fetchMock.mockImplementation(() => Promise.resolve(Response.json([notification()])))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchNotifications('all')).resolves.toEqual([notification()])
    await fetchNotifications('unread')

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/notifications')
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/notifications?read=false&status=OPEN')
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
})
