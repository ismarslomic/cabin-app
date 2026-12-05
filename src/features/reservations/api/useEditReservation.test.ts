import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetProfileStore, useProfile } from '@/features/profile/api/profile-store.ts'
import { useEditReservation } from '@/features/reservations/api/useEditReservation.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'

function stubProfile(role: 'ADMIN' | 'FAMILY_USER' | 'GUEST_USER') {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      typeof input === 'string' && input === '/api/me'
        ? Promise.resolve(Response.json({ id: 'g1', role }))
        : Promise.reject(new TypeError('Failed to fetch')),
    ),
  )
}

describe('useEditReservation', () => {
  afterEach(() => {
    resetProfileStore()
    resetFailureFeedback()
  })

  it('has no editReservation until the profile is known', () => {
    stubProfile('FAMILY_USER')
    const { result } = renderHook(() => useEditReservation())

    expect(result.current.editReservation).toBeUndefined()
  })

  it('has no editReservation for a guest user', async () => {
    stubProfile('GUEST_USER')
    const { result } = renderHook(() => ({ edit: useEditReservation(), profile: useProfile() }))

    await waitFor(() => {
      expect(result.current.profile.status).toBe('ready')
    })
    expect(result.current.edit.editReservation).toBeUndefined()
  })

  it('opens for the given id and keeps the id while closing', async () => {
    stubProfile('FAMILY_USER')
    const { result } = renderHook(() => useEditReservation())
    await waitFor(() => {
      expect(result.current.editReservation).toBeDefined()
    })
    expect(result.current.editorProps).toMatchObject({ opened: false, reservationId: '' })

    act(() => {
      result.current.editReservation?.('_r1')
    })
    expect(result.current.editorProps).toMatchObject({ opened: true, reservationId: '_r1' })

    act(() => {
      result.current.editorProps.onClose()
    })
    expect(result.current.editorProps).toMatchObject({ opened: false, reservationId: '_r1' })
  })
})
