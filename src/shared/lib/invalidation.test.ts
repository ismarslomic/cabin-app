import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StrictMode } from 'react'
import {
  invalidate,
  resetInvalidations,
  useInvalidation,
  useOnInvalidation,
} from '@/shared/lib/invalidation.ts'

describe('invalidation', () => {
  afterEach(() => {
    resetInvalidations()
  })

  it('starts at 0 and moves for every invalidate of its topic', () => {
    const { result } = renderHook(() => useInvalidation('things'))
    expect(result.current).toBe(0)

    act(() => {
      invalidate('things')
    })
    expect(result.current).toBe(1)

    act(() => {
      invalidate('things')
    })
    expect(result.current).toBe(2)
  })

  it('leaves the other topics alone', () => {
    const { result } = renderHook(() => useInvalidation('things'))

    act(() => {
      invalidate('others')
    })

    expect(result.current).toBe(0)
  })

  it('moves the counter of every page that reads the topic', () => {
    const first = renderHook(() => useInvalidation('things'))
    const second = renderHook(() => useInvalidation('things'))

    act(() => {
      invalidate('things')
    })

    expect(first.result.current).toBe(1)
    expect(second.result.current).toBe(1)
  })

  it('stops telling a page that unmounted', () => {
    const { result, unmount } = renderHook(() => useInvalidation('things'))
    unmount()

    act(() => {
      invalidate('things')
    })

    expect(result.current).toBe(0)
  })

  it('forgets the counters on reset', () => {
    invalidate('things')
    resetInvalidations()

    const { result } = renderHook(() => useInvalidation('things'))
    expect(result.current).toBe(0)
  })

  describe('useOnInvalidation', () => {
    it('does not call back on mount, and calls back once per invalidate', () => {
      const onChange = vi.fn()
      renderHook(() => {
        useOnInvalidation('things', onChange)
      })
      expect(onChange).not.toHaveBeenCalled()

      act(() => {
        invalidate('things')
      })
      expect(onChange).toHaveBeenCalledTimes(1)

      act(() => {
        invalidate('things')
      })
      expect(onChange).toHaveBeenCalledTimes(2)
    })

    it('does not call back for another topic', () => {
      const onChange = vi.fn()
      renderHook(() => {
        useOnInvalidation('things', onChange)
      })

      act(() => {
        invalidate('others')
      })

      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not call back twice under StrictMode', () => {
      const onChange = vi.fn()
      renderHook(
        () => {
          useOnInvalidation('things', onChange)
        },
        { wrapper: StrictMode },
      )

      act(() => {
        invalidate('things')
      })

      expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('calls the latest callback, not the one of the first render', () => {
      const first = vi.fn()
      const second = vi.fn()
      const { rerender } = renderHook(
        ({ onChange }) => {
          useOnInvalidation('things', onChange)
        },
        { initialProps: { onChange: first } },
      )

      rerender({ onChange: second })
      act(() => {
        invalidate('things')
      })

      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
    })

    it('does not call back after it unmounted', () => {
      const onChange = vi.fn()
      const { unmount } = renderHook(() => {
        useOnInvalidation('things', onChange)
      })
      unmount()

      act(() => {
        invalidate('things')
      })

      expect(onChange).not.toHaveBeenCalled()
    })
  })
})
