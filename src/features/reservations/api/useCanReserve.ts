import { useProfile } from '@/features/profile/index.ts'
import { canCreateReservation, canEditReservation } from '@/features/reservations/lib/access.ts'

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
