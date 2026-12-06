import { Page, Popup } from 'framework7-react'
import { useMemo, useState } from 'react'
import { reloadProfile, useProfile } from '@/features/profile/index.ts'
import { describeSaveFailure } from '@/features/reservations/api/error-texts.ts'
import { createReservation } from '@/features/reservations/api/reservations-api.ts'
import { useReservationFlowData } from '@/features/reservations/api/useReservationFlowData.ts'
import FlowSkeleton from '@/features/reservations/components/FlowSkeleton.tsx'
import ReservationForm, {
  type ReservationFormTexts,
  type SubmitResult,
} from '@/features/reservations/components/ReservationForm.tsx'
import {
  buildCreateRequest,
  defaultGuests,
  initialPeriod,
  type DraftGuest,
  type DraftPeriod,
} from '@/features/reservations/lib/draft.ts'
import { classifyFailure } from '@/shared/lib/api-error.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import ModalNavbar from '@/shared/ui/ModalNavbar.tsx'

const texts: ReservationFormTexts = {
  title: 'Ny reservasjon',
  confirmLabel: 'Opprett',
  cancelTitle: 'Forkast reservasjonen?',
  cancelBody: 'Det du har fylt ut blir ikke lagret.',
}

interface FlowProps {
  onCreated?: () => void
  onClose: () => void
}

// Loads what the flow needs (reservations, guests, the current user), then shows the draft flow.
function ReservationFlow({ onCreated, onClose }: FlowProps) {
  const today = useMemo(() => todayInOslo(), [])
  const { data, reload } = useReservationFlowData(today, onClose)
  const profile = useProfile()
  const guests = data.status === 'ready' ? data.guests : undefined
  const currentUserId = profile.status === 'ready' ? profile.profile.id : undefined
  const startPeriod = useMemo(() => initialPeriod(today), [today])
  // The draft starts from the family and the current user.
  const startGuests = useMemo(
    () => (guests && currentUserId ? defaultGuests(guests, currentUserId) : []),
    [guests, currentUserId],
  )

  const submit = async (period: DraftPeriod, draftGuests: DraftGuest[]): Promise<SubmitResult> => {
    try {
      await createReservation(buildCreateRequest(period, draftGuests))
    } catch (error) {
      return { status: 'failed', failure: classifyFailure(error) }
    }
    // The reservation exists. Home needs to know, whether or not the popup is still ours.
    onCreated?.()
    return { status: 'saved' }
  }

  if (data.status === 'ready' && profile.status === 'ready') {
    return (
      <ReservationForm
        today={today}
        reservations={data.reservations}
        guests={data.guests}
        initialPeriod={startPeriod}
        initialGuests={startGuests}
        texts={texts}
        onSubmit={submit}
        describeFailure={(failure) => describeSaveFailure(failure, 'create')}
        onClose={onClose}
      />
    )
  }

  const failed = data.status === 'error' || profile.status === 'error'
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
        <ErrorState
          message="Kunne ikke hente data til reservasjonen."
          onRetry={() => {
            reload()
            if (profile.status === 'error') void reloadProfile()
          }}
        />
      ) : (
        <FlowSkeleton />
      )}
    </Page>
  )
}

interface NewReservationPopupProps {
  opened: boolean
  /** A reservation was created; the popup is closed right after. */
  onCreated?: () => void
  onClose: () => void
}

// The flow for a new reservation, in a modal. Only the "Avbryt" button closes it: swipe-to-close
// and a tap on the backdrop would throw the draft away without asking (Framework7 has no way to
// veto them).
export default function NewReservationPopup({
  opened,
  onCreated,
  onClose,
}: NewReservationPopupProps) {
  // Framework7 renders a popup's content also while it is closed. The flow is mounted when the
  // popup opens and removed when it has closed, so every opening starts with today's date, a
  // fresh draft and a fresh load.
  const [mounted, setMounted] = useState(false)
  if (opened && !mounted) setMounted(true)

  return (
    <Popup
      opened={opened}
      swipeToClose={false}
      closeByBackdropClick={false}
      onPopupClosed={() => {
        setMounted(false)
        // Closed by something other than the parent (such as a route change): tell the parent.
        if (opened) onClose()
      }}
    >
      {mounted && <ReservationFlow onCreated={onCreated} onClose={onClose} />}
    </Popup>
  )
}
