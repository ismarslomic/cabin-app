import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  appFetch,
  LOGIN_RELOAD_GUARD_MS,
  reloadForLogin,
  resetLoginReload,
  runUserAction,
  SessionExpiredError,
} from '@/shared/lib/http.ts'

const fetchMock = vi.fn()

describe('appFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    fetchMock.mockReset()
  })

  it('sends X-Requested-With and keeps the caller options', async () => {
    fetchMock.mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    const response = await appFetch('/api/x', {
      cache: 'no-store',
      headers: { Accept: 'text/plain' },
    })

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    const headers = new Headers(init.headers)
    expect(headers.get('X-Requested-With')).toBe('XMLHttpRequest')
    expect(headers.get('Accept')).toBe('text/plain')
    expect(init.cache).toBe('no-store')
    expect(await response.text()).toBe('ok')
  })

  it('throws SessionExpiredError on 401', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(appFetch('/api/x')).rejects.toBeInstanceOf(SessionExpiredError)
  })

  it('returns other error statuses to the caller', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)

    expect((await appFetch('/api/x')).status).toBe(500)
  })
})

describe('reloadForLogin', () => {
  const reload = vi.fn()
  const unregister = vi.fn(() => Promise.resolve(true))
  const deleteCache = vi.fn(() => Promise.resolve(true))

  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
    resetLoginReload()
    vi.stubGlobal('location', { reload })
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistrations: () => Promise.resolve([{ unregister }]) },
    })
    vi.stubGlobal('caches', { keys: () => Promise.resolve(['precache']), delete: deleteCache })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    reload.mockReset()
    unregister.mockClear()
    deleteCache.mockClear()
  })

  it('drops the service worker and its caches, then reloads', async () => {
    expect(reloadForLogin()).toBe(true)
    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })

    expect(unregister).toHaveBeenCalledOnce()
    expect(deleteCache).toHaveBeenCalledWith('precache')
  })

  it('answers failures that arrive together while the page is reloading with true', async () => {
    expect(reloadForLogin()).toBe(true)
    expect(reloadForLogin()).toBe(true)

    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })
    expect(unregister).toHaveBeenCalledOnce()
  })

  it('reloads even when the cleanup fails', async () => {
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistrations: () => Promise.reject(new Error('no service worker')) },
    })

    expect(reloadForLogin()).toBe(true)

    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })
    expect(unregister).not.toHaveBeenCalled()
  })

  it('reloads even when the Cache API is missing', async () => {
    vi.stubGlobal('caches', undefined)

    expect(reloadForLogin()).toBe(true)

    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })
  })

  it('reloads without a guard when sessionStorage is blocked', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })

    expect(reloadForLogin()).toBe(true)

    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()

      resetLoginReload()
      expect(reloadForLogin()).toBe(true)
    })
  })

  it('does not reload again within the guard time of an earlier reload, but does after it', async () => {
    sessionStorage.setItem('login-reload-at', String(Date.now()))
    expect(reloadForLogin()).toBe(false)

    vi.advanceTimersByTime(LOGIN_RELOAD_GUARD_MS)
    expect(reloadForLogin()).toBe(true)
    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })
  })

  it('always reloads during a user action', async () => {
    sessionStorage.setItem('login-reload-at', String(Date.now()))
    expect(reloadForLogin()).toBe(false)

    const inAction = await runUserAction(() => Promise.resolve(reloadForLogin()))

    expect(inAction).toBe(true)
    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })
  })

  it('ends the user action when it fails', async () => {
    sessionStorage.setItem('login-reload-at', String(Date.now()))
    await expect(runUserAction(() => Promise.reject(new Error('x')))).rejects.toThrow('x')
    expect(reloadForLogin()).toBe(false)
  })
})
