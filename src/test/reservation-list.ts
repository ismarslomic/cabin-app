/**
 * A `GET /api/reservations` answer: the reservations in the three groups of the live stats. The
 * reservation flow flattens the groups, so tests that only need "some reservations" pass `next`.
 *
 * @example
 * Response.json(reservationList({ next: [{ id: 'r1' }] }))
 */
export function reservationList<T>({
  previous = [],
  current = [],
  next = [],
}: { previous?: T[]; current?: T[]; next?: T[] } = {}) {
  return { previousReservations: previous, currentReservations: current, nextReservations: next }
}
