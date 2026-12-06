/** The Cloudflare Access session has expired (Access answered 401 instead of the app). */
export class SessionExpiredError extends Error {
  constructor() {
    super('Session expired')
    this.name = 'SessionExpiredError'
  }
}

/** How long after an automatic reload for the login another one is not allowed. */
export const LOGIN_RELOAD_GUARD_MS = 30_000
const LOGIN_RELOAD_KEY = 'login-reload-at'

let userActions = 0
let reloading = false

/**
 * Runs something the user started (a pull-to-refresh). While it runs, `reloadForLogin` skips its
 * loop guard: the user asked, so an expired session is answered every time. Any other request that
 * fails in the same window skips the guard too.
 *
 * @example
 * await runUserAction(() => reload())
 */
export async function runUserAction<T>(action: () => Promise<T>): Promise<T> {
  userActions++
  try {
    return await action()
  } finally {
    userActions--
  }
}

/** Drops the service worker and its caches, then reloads so the request goes through the Access login. */
export async function signInAgain(): Promise<void> {
  // Best effort: without a service worker or the Cache API (dev, an insecure context) the reload
  // still has to happen.
  try {
    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(registrations.map((registration) => registration.unregister()))
    const cacheNames = await caches.keys()
    await Promise.all(cacheNames.map((name) => caches.delete(name)))
  } catch {
    // Nothing to clean up, or it failed; reload anyway.
  }
  window.location.reload()
}

/**
 * Sends the user to the Cloudflare Access login after a `SessionExpiredError`. An installed PWA
 * serves the app from the service worker, so a plain reload never reaches Access and would fail
 * with `401` again, over and over; the service worker and caches are dropped first (`signInAgain`).
 * Shows no message, as the login itself explains the situation.
 *
 * An automatic call does not reload again within `LOGIN_RELOAD_GUARD_MS` of the last one, to stop a
 * reload loop; it returns `false` then and the caller shows its normal error. A call during
 * `runUserAction` always reloads.
 *
 * Several failures at once (a page loads three things) all get `true`: the page is reloading.
 *
 * @returns `true` when the page is reloading
 */
export function reloadForLogin(): boolean {
  if (reloading) return true
  const now = Date.now()
  try {
    if (userActions === 0) {
      const last = Number(sessionStorage.getItem(LOGIN_RELOAD_KEY))
      if (last && now - last < LOGIN_RELOAD_GUARD_MS) return false
    }
    sessionStorage.setItem(LOGIN_RELOAD_KEY, String(now))
  } catch {
    // Storage is blocked (some privacy modes): no guard, the reload still happens.
  }
  reloading = true
  void signInAgain()
  return true
}

/**
 * The only way the app makes HTTP requests. The app sits behind Cloudflare Access, which redirects
 * a request with an expired session to its login page; the browser reports that as an opaque CORS
 * or CSP error. With `X-Requested-With: XMLHttpRequest` Access answers `401` instead, which this
 * turns into a `SessionExpiredError` the caller can handle.
 */
export async function appFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('X-Requested-With', 'XMLHttpRequest')

  const response = await fetch(input, { ...init, headers })
  if (response.status === 401) throw new SessionExpiredError()
  return response
}

/** For tests: forget that a reload for the login has started. */
export function resetLoginReload(): void {
  reloading = false
}
