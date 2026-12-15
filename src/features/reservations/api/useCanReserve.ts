import { useProfile } from '@/features/profile/index.ts'
import {
  canCreateGuest,
  canCreateReservation,
  canEditReservation,
} from '@/features/reservations/lib/access.ts'

/** Whether to show a way to reserve: only once the profile is known and its role may. */
export function useCanReserve(): boolean {
  const profile = useProfile()
  return profile.status === 'ready' && canCreateReservation(profile.profile.role)
}

/** Whether to show a way to edit a reservation: only once the profile is known and its role may. */
export function useCanEditReservation(): boolean {
  const profile = useProfile()
  return profile.status === 'ready' && canEditReservation(profile.profile.role)
}

/** Whether to show a way to register a new guest: only once the profile is known and its role may. */
export function useCanCreateGuest(): boolean {
  const profile = useProfile()
  return profile.status === 'ready' && canCreateGuest(profile.profile.role)
}
