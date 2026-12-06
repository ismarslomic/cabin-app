import { useState } from 'react'
import { useCanEditReservation } from '@/features/reservations/api/useCanReserve.ts'

/**
 * The state a page needs to open `EditReservationPopup` from a reservation card.
 * `editReservation` is the card's `onEdit`: undefined when the user may not edit, so the card is
 * not tappable. `editorProps` is spread on the popup. The page adds no reload for a change: pages
 * that show reservations refetch through `useOnReservationsChanged`.
 * The id stays while the popup closes, so its content does not change during the slide away.
 */
export function useEditReservation() {
  const canEdit = useCanEditReservation()
  const [reservationId, setReservationId] = useState<string>()
  const [opened, setOpened] = useState(false)

  const editReservation = canEdit
    ? (id: string) => {
        setReservationId(id)
        setOpened(true)
      }
    : undefined

  const editorProps = {
    opened,
    // Never read while closed: the editor is mounted only while it is open.
    reservationId: reservationId ?? '',
    onClose: () => {
      setOpened(false)
    },
  }

  return { editReservation, editorProps }
}
