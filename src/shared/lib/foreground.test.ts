import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOnForeground } from '@/shared/lib/foreground.ts'

function setVisibility(state: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useOnForeground', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calls back when the page becomes visible, not when it is hidden', () => {
    const onForeground = vi.fn()
    renderHook(() => {
      useOnForeground(onForeground)
    })
    expect(onForeground).not.toHaveBeenCalled()

    setVisibility('hidden')
    expect(onForeground).not.toHaveBeenCalled()

    setVisibility('visible')
    expect(onForeground).toHaveBeenCalledTimes(1)
  })

  it('calls the latest callback', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = renderHook(
      ({ callback }) => {
        useOnForeground(callback)
      },
      { initialProps: { callback: first } },
    )
    rerender({ callback: second })

    setVisibility('visible')

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('stops listening when unmounted', () => {
    const onForeground = vi.fn()
    const { unmount } = renderHook(() => {
      useOnForeground(onForeground)
    })
    unmount()

    setVisibility('visible')

    expect(onForeground).not.toHaveBeenCalled()
  })
})
