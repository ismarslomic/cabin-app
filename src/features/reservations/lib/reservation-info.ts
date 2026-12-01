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

function whoAndWhen(who: string, instant: string, guests: Guest[], today: string): string {
  const person = guests.find((guest) => guest.id === who)
  const name = person ? guestName(person) : who
  const { date, time } = instantToOslo(instant)
  return `${name} ${formatDate(date, today)} kl. ${time}`
}

/**
 * The audit lines of a reservation: "Opprettet av <name> <date> kl. <time>" and, when it has been
 * edited (`updatedTime` is null until then), "Endret av ...". `createdBy` and `updatedBy` are a guest id or `system`, which is not a
 * guest: a name that is not found is shown as it is. Dates and times are Oslo time.
 *
 * @example
 * auditTexts(reservation, guests, '2026-11-23')
 * // ['Opprettet av Ola Nordmann man 1. juni kl. 11:15', 'Endret av Kari Hansen tir 2. juni kl. 08:00']
 */
export function auditTexts(reservation: Reservation, guests: Guest[], today: string): string[] {
  const lines = [
    `Opprettet av ${whoAndWhen(reservation.createdBy, reservation.createdTime, guests, today)}`,
  ]
  const { updatedTime, updatedBy } = reservation
  if (updatedTime && updatedBy) {
    lines.push(`Endret av ${whoAndWhen(updatedBy, updatedTime, guests, today)}`)
  }
  return lines
}
