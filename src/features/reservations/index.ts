// What other features may use of the reservations feature.
export { useCanReserve } from '@/features/reservations/api/useCanReserve.ts'
export { useEditReservation } from '@/features/reservations/api/useEditReservation.ts'
export { default as AvatarStack } from '@/features/reservations/components/AvatarStack.tsx'
export {
  default as EditReservationPopup,
  type ReservationChange,
} from '@/features/reservations/components/EditReservationPopup.tsx'
export { default as ReservationCard } from '@/features/reservations/components/ReservationCard.tsx'
export { default as ReservationCardSkeleton } from '@/features/reservations/components/ReservationCardSkeleton.tsx'
export { default as NewReservationPopup } from '@/features/reservations/components/NewReservationPopup.tsx'
export { currentStatusText, isAtCabin, nextStatusText } from '@/features/reservations/lib/status.ts'
