import type { components } from '@/shared/api/schema.ts'

type Schemas = components['schemas']

export type Guest = Schemas['GuestResponse']
export type GuestCreate = Schemas['GuestCreate']
/** What a reservation card needs of a guest: both the live stats' and a reservation's guests fit. */
export type CardGuest = Pick<
  Schemas['ReservationGuestResponse'],
  'guestId' | 'firstName' | 'avatarUrl' | 'stayStartDate' | 'stayEndDate'
>
export type Reservation = Schemas['ReservationResponse']
export type ReservationList = Schemas['ReservationListResponse']
export type ReservationCreate = Schemas['ReservationCreate']
export type ReservationUpdate = Schemas['ReservationUpdate']
