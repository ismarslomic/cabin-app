import type { Guest, Reservation } from '@/features/reservations/api/types.ts'
import { guestName } from '@/features/reservations/lib/guests.ts'
import { formatDate } from '@/shared/lib/dates.ts'
import { instantToOslo } from '@/shared/lib/times.ts'

/** Whether the reservation has a check-in or a check-out (the server derives them). */
export function hasCheckInOut(reservation: Reservation): boolean {
  return reservation.checkIn != null || reservation.checkOut != null
}

/**
 * Whether deleting the reservation changes statistics: it is over, or it has a check-in or a
 * check-out.
 */
export function deleteChangesStatistics(reservation: Reservation): boolean {
  return reservation.status === 'COMPLETED' || hasCheckInOut(reservation)
}

/**
 * "Opprettet av <name> <date>". `createdBy` is a guest id or `system`, which is not a guest: a
 * name that is not found is shown as it is. The date is the Oslo date of `createdTime`.
 *
 * @example
 * createdByText(reservation, guests, '2026-11-23') // 'Opprettet av Ola Nordmann man 1. juni'
 */
export function createdByText(reservation: Reservation, guests: Guest[], today: string): string {
  const creator = guests.find((guest) => guest.id === reservation.createdBy)
  const name = creator ? guestName(creator) : reservation.createdBy
  const date = formatDate(instantToOslo(reservation.createdTime).date, today)
  return `Opprettet av ${name} ${date}`
}
