import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reloadForLogin, resetLoginReload } from '@/shared/lib/http.ts'
import AppPage from '@/shared/ui/AppPage.tsx'

const refresh = vi.hoisted(() => ({ refreshApp: vi.fn(() => Promise.resolve()) }))
const page = vi.hoisted(() => ({
  props: undefined as { onPtrRefresh?: (done: () => void) => void } | undefined,
}))

vi.mock('@/shared/lib/app-refresh.ts', () => refresh)
vi.mock('framework7-react', () => ({
  Page: (props: { onPtrRefresh?: (done: () => void) => void }) => {
    page.props = props
    return null
  },
}))

describe('AppPage pull-to-refresh', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    resetLoginReload()
  })

  it('checks for an app update, runs the page action and then finishes', async () => {
    const onRefresh = vi.fn(() => Promise.resolve())
    const done = vi.fn()
    render(<AppPage onRefresh={onRefresh} />)

    await act(async () => {
      page.props?.onPtrRefresh?.(done)
      await Promise.resolve()
    })

    expect(refresh.refreshApp).toHaveBeenCalled()
    expect(onRefresh).toHaveBeenCalled()
    expect(done).toHaveBeenCalled()
  })

  it('works without a page action', async () => {
    const done = vi.fn()
    render(<AppPage />)

    await act(async () => {
      page.props?.onPtrRefresh?.(done)
      await Promise.resolve()
    })

    expect(done).toHaveBeenCalled()
  })

  it('lets a failed refresh reload for the login even right after an automatic reload', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => String(Date.now()),
      setItem: vi.fn(),
    })
    vi.stubGlobal('navigator', { serviceWorker: { getRegistrations: () => Promise.resolve([]) } })
    vi.stubGlobal('caches', { keys: () => Promise.resolve([]) })
    const done = vi.fn()
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    let inRefresh: boolean | undefined
    render(
      <AppPage
        onRefresh={() => Promise.resolve().then(() => void (inRefresh = reloadForLogin()))}
      />,
    )

    await act(async () => {
      page.props?.onPtrRefresh?.(done)
      await Promise.resolve()
    })
    await vi.waitFor(() => {
      expect(done).toHaveBeenCalled()
    })
    resetLoginReload()
    const automatic = reloadForLogin()

    expect(inRefresh).toBe(true)
    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalledOnce()
    })
    expect(automatic).toBe(false)
  })
})
