// What other features may use of the reservations feature.
export { fetchReservationGroups } from '@/features/reservations/api/reservations-api.ts'
export {
  notifyReservationsChanged,
  useOnReservationsChanged,
} from '@/features/reservations/events/reservations-changed.ts'
export type { Reservation, ReservationList } from '@/features/reservations/api/types.ts'
export { useCanReserve } from '@/features/reservations/api/useCanReserve.ts'
export { useEditReservation } from '@/features/reservations/api/useEditReservation.ts'
export { default as AvatarStack } from '@/features/reservations/components/AvatarStack.tsx'
export {
  default as EditReservationPopup,
  type ReservationChange,
} from '@/features/reservations/components/EditReservationPopup.tsx'
export { default as CheckInOutSection } from '@/features/reservations/components/CheckInOutSection.tsx'
export { default as ReservationCard } from '@/features/reservations/components/ReservationCard.tsx'
export { default as ReservationCardSkeleton } from '@/features/reservations/components/ReservationCardSkeleton.tsx'
export { default as NewReservationPopup } from '@/features/reservations/components/NewReservationPopup.tsx'
export { currentStatusText, isAtCabin, nextStatusText } from '@/features/reservations/lib/status.ts'
