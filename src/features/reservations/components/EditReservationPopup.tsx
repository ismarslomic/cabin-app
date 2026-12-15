import { f7, Page, Popup } from 'framework7-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  describeDeleteFailure,
  describeSaveFailure,
} from '@/features/reservations/api/error-texts.ts'
import {
  deleteReservation,
  updateReservation,
} from '@/features/reservations/api/reservations-api.ts'
import { notifyReservationsChanged } from '@/features/reservations/events/reservations-changed.ts'
import type { Guest, Reservation } from '@/features/reservations/api/types.ts'
import { useReservationFlowData } from '@/features/reservations/api/useReservationFlowData.ts'
import FlowSkeleton from '@/features/reservations/components/FlowSkeleton.tsx'
import ReservationForm, {
  type ReservationFormTexts,
  type SubmitResult,
} from '@/features/reservations/components/ReservationForm.tsx'
import {
  buildUpdateRequest,
  draftFromReservation,
  type DraftGuest,
  type DraftPeriod,
} from '@/features/reservations/lib/draft.ts'
import {
  auditTexts,
  deleteChangesStatistics,
} from '@/features/reservations/lib/reservation-info.ts'
import { classifyFailure, hasApiStatus } from '@/shared/lib/api-error.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import ModalNavbar from '@/shared/ui/ModalNavbar.tsx'

/** What happened to the reservation: saved, deleted, or it was already gone. */
export type ReservationChange = 'saved' | 'deleted' | 'gone'

const texts: ReservationFormTexts = {
  title: 'Rediger reservasjon',
  confirmLabel: 'Lagre',
  cancelTitle: 'Forkast endringene?',
  cancelBody: 'Det du har endret blir ikke lagret.',
}

const CONFLICT_TEXT = 'Reservasjonen er endret av noen andre.'
const GONE_TEXT = 'Reservasjonen finnes ikke lenger.'

interface EditFlowProps {
  reservationId: string
  onChanged?: (change: ReservationChange) => void
  /** Loads everything again, with a fresh draft and `version`. */
  onReload: () => void
  onClose: () => void
}

interface LoadedProps extends Omit<EditFlowProps, 'reservationId'> {
  today: string
  reservation: Reservation
  reservations: Reservation[]
  guests: Guest[]
  /** False once the popup is gone: then there is nothing to close. */
  alive: { current: boolean }
}

// A blocking alert for a change by someone else: the only way on is to load the reservation again.
function showConflictAlert(onReload: () => void) {
  f7.dialog
    .create({
      text: CONFLICT_TEXT,
      buttons: [{ text: 'Last inn på nytt', onClick: onReload }],
    })
    .open()
}

// The reservation is gone: tell the caller after the alert, and close if the popup is still open.
function showGoneAlert(
  onChanged: ((change: ReservationChange) => void) | undefined,
  alive: { current: boolean },
  onClose: () => void,
) {
  f7.dialog.alert(GONE_TEXT, () => {
    // The lists that still show it are out of date too.
    notifyReservationsChanged()
    onChanged?.('gone')
    if (alive.current) onClose()
  })
}

// The form for a loaded reservation: the draft starts from it; the requests carry its `version`.
function LoadedForm({
  today,
  reservation,
  reservations,
  guests,
  alive,
  onChanged,
  onReload,
  onClose,
}: LoadedProps) {
  const start = useMemo(() => draftFromReservation(reservation), [reservation])

  const submit = async (period: DraftPeriod, draftGuests: DraftGuest[]): Promise<SubmitResult> => {
    try {
      await updateReservation(reservation.id, buildUpdateRequest(reservation, period, draftGuests))
    } catch (error) {
      const failure = classifyFailure(error)
      if (hasApiStatus(failure, 412)) {
        showConflictAlert(onReload)
        return { status: 'handled' }
      }
      if (hasApiStatus(failure, 404)) {
        showGoneAlert(onChanged, alive, onClose)
        return { status: 'handled' }
      }
      return { status: 'failed', failure }
    }
    onChanged?.('saved')
    return { status: 'saved' }
  }

  const remove = async (): Promise<SubmitResult> => {
    try {
      await deleteReservation(reservation.id, reservation.version)
    } catch (error) {
      const failure = classifyFailure(error)
      // Session, access and network are for the form; the rest is read here.
      if (failure.kind !== 'api') return { status: 'failed', failure }
      const described = describeDeleteFailure(failure)
      // Already gone is what the user wanted.
      if (described.kind === 'gone') {
        notifyReservationsChanged()
        onChanged?.('deleted')
        return { status: 'saved' }
      }
      if (described.kind === 'conflict') {
        showConflictAlert(onReload)
        return { status: 'handled' }
      }
      return { status: 'rejected', text: described.text }
    }
    onChanged?.('deleted')
    return { status: 'saved' }
  }

  return (
    <ReservationForm
      today={today}
      reservations={reservations}
      guests={guests}
      initialPeriod={start.period}
      initialGuests={start.guests}
      texts={texts}
      onSubmit={submit}
      describeFailure={(failure) => describeSaveFailure(failure, 'edit')}
      edit={{
        checkIn: reservation.checkIn,
        checkOut: reservation.checkOut,
        deleteChangesStatistics: deleteChangesStatistics(reservation),
        footer: auditTexts(reservation, guests, today),
        onDelete: remove,
      }}
      onClose={onClose}
    />
  )
}

// Loads the reservation (by id, always fresh), the booked days and the guests, then shows the form.
function EditFlow({ reservationId, onChanged, onReload, onClose }: EditFlowProps) {
  const today = useMemo(() => todayInOslo(), [])
  const { data, reload } = useReservationFlowData(today, onClose, reservationId)
  // A request can outlive the popup (it was closed meanwhile): then there is nothing to close.
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const isGone = data.status === 'gone'
  // StrictMode runs effects twice: tell about it, and show the alert, once.
  const goneHandled = useRef(false)
  useEffect(() => {
    if (!isGone || goneHandled.current) return
    goneHandled.current = true
    showGoneAlert(onChanged, alive, onClose)
  }, [isGone, onChanged, onClose])

  if (data.status === 'ready' && data.reservation) {
    return (
      <LoadedForm
        // A form belongs to one reservation: if the id ever changes while mounted, the draft starts fresh.
        key={data.reservation.id}
        today={today}
        reservation={data.reservation}
        reservations={data.reservations}
        guests={data.guests}
        alive={alive}
        onChanged={onChanged}
        onReload={onReload}
        onClose={onClose}
      />
    )
  }

  const failed = data.status === 'error'
  return (
    <Page>
      {/* The check is there, dimmed, so the navbar does not change when the data arrives. */}
      <ModalNavbar
        title={texts.title}
        closeLabel="Avbryt"
        onClose={onClose}
        confirm={{ label: texts.confirmLabel, disabled: true }}
      />
      {failed ? (
        <ErrorState message="Kunne ikke hente reservasjonen." onRetry={reload} />
      ) : (
        <FlowSkeleton edit />
      )}
    </Page>
  )
}

interface EditReservationPopupProps {
  opened: boolean
  /** The reservation to edit; it is loaded by id when the popup opens. */
  reservationId: string
  /** The reservation was saved, deleted or found gone; the popup is closed right after. */
  onChanged?: (change: ReservationChange) => void
  onClose: () => void
}

// The editor of an existing reservation, in a modal. Only "Avbryt" closes it (see
// `NewReservationPopup`). "Last inn på nytt" after a change by someone else remounts the flow, so
// the draft, the `version` and the loaded data are fresh.
export default function EditReservationPopup({
  opened,
  reservationId,
  onChanged,
  onClose,
}: EditReservationPopupProps) {
  // Framework7 renders a popup's content also while it is closed: mount it when it opens and
  // remove it when it has closed, so every opening starts with a fresh load.
  const [mounted, setMounted] = useState(false)
  if (opened && !mounted) setMounted(true)
  const [session, setSession] = useState(0)

  return (
    <Popup
      opened={opened}
      swipeToClose={false}
      closeByBackdropClick={false}
      onPopupClosed={() => {
        setMounted(false)
        if (opened) onClose()
      }}
    >
      {mounted && (
        <EditFlow
          key={session}
          reservationId={reservationId}
          onChanged={onChanged}
          onReload={() => {
            setSession((n) => n + 1)
          }}
          onClose={onClose}
        />
      )}
    </Popup>
  )
}
