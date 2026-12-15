import {
  Actions,
  ActionsButton,
  ActionsGroup,
  ActionsLabel,
  BlockFooter,
  List,
  ListButton,
  Page,
} from 'framework7-react'
import { useEffect, useRef, useState } from 'react'
import { useCanCreateGuest } from '@/features/reservations/api/useCanReserve.ts'
import type { PeriodProblem, SaveFailure } from '@/features/reservations/api/error-texts.ts'
import type { Guest, Reservation } from '@/features/reservations/api/types.ts'
import GuestDetail from '@/features/reservations/components/GuestDetail.tsx'
import NewGuestPopup from '@/features/reservations/components/NewGuestPopup.tsx'
import GuestPicker from '@/features/reservations/components/GuestPicker.tsx'
import CheckInOutSection from '@/features/reservations/components/CheckInOutSection.tsx'
import GuestsSection from '@/features/reservations/components/GuestsSection.tsx'
import '@/features/reservations/components/NewReservationPopup.css'
import PeriodSection from '@/features/reservations/components/PeriodSection.tsx'
import {
  isSameGuests,
  isSamePeriod,
  reconcileGuestDates,
  type DraftGuest,
  type DraftPeriod,
} from '@/features/reservations/lib/draft.ts'
import { addGuests, guestsToAdd, MAX_GUESTS } from '@/features/reservations/lib/guests.ts'
import { periodIssueText } from '@/features/reservations/lib/period-issue.ts'
import type { Failure } from '@/shared/lib/api-error.ts'
import { handleCommonFailure } from '@/shared/ui/failure-feedback.ts'
import ModalNavbar from '@/shared/ui/ModalNavbar.tsx'

/** What a wrapper tells the form after it sent the request. */
export type SubmitResult =
  /** The request went through; the wrapper has reported it, the form closes. */
  | { status: 'saved' }
  /** The wrapper dealt with the failure itself (for example an alert); the form only unlocks. */
  | { status: 'handled' }
  /** A text to show under the guest list (a failure that `describeFailure` does not cover). */
  | { status: 'rejected'; text: string }
  /** A failure for the form: the app-wide handling first, then where the user can fix it. */
  | { status: 'failed'; failure: Failure }

export interface ReservationFormTexts {
  title: string
  confirmLabel: string
  cancelTitle: string
  cancelBody: string
}

/** What only an edit has. Its absence means a new reservation; `initialPeriod`/`initialGuests` are the loaded ones. */
export interface ReservationFormEdit {
  /** The registered check-in and check-out, shown in their own card; changing the times makes the server derive them again. */
  checkIn?: Reservation['checkIn']
  checkOut?: Reservation['checkOut']
  /** Deleting changes statistics (the reservation is over, or has a check-in or check-out). */
  deleteChangesStatistics: boolean
  /** The audit lines ("Opprettet av ...", "Endret av ..."), below the delete button. */
  footer: string[]
  /** Sends the delete request; same results as `onSubmit`. */
  onDelete: () => Promise<SubmitResult>
}

interface ReservationFormProps {
  today: string
  /** The booked days to show: the reservations the new period must not overlap. */
  reservations: Reservation[]
  guests: Guest[]
  initialPeriod: DraftPeriod
  initialGuests: DraftGuest[]
  texts: ReservationFormTexts
  /** Sends the request. It catches errors and classifies them, so the form never sees a throw. */
  onSubmit: (period: DraftPeriod, guests: DraftGuest[]) => Promise<SubmitResult>
  /** Maps a failure that is not handled for the whole app to a period problem or a text. */
  describeFailure: (failure: Failure) => SaveFailure
  /** Makes it the form of an existing reservation: no quick picks, the loaded period is exempt from the range rules, a note, the footer and a delete button. */
  edit?: ReservationFormEdit
  onClose: () => void
}

// The period and the guests on one page, in a modal: the part that a new and an edited reservation
// share. The wrapper loads the data and owns the request.
export default function ReservationForm({
  today,
  reservations,
  guests,
  initialPeriod: initial,
  initialGuests,
  texts,
  onSubmit,
  describeFailure,
  edit,
  onClose,
}: ReservationFormProps) {
  const [period, setPeriod] = useState(initial)
  const [draftGuests, setDraftGuests] = useState(initialGuests)
  // The guests whose own dates a new period removed (the note on the guest list names them).
  const [resetGuestIds, setResetGuestIds] = useState<string[]>([])
  const [openGuestId, setOpenGuestId] = useState<string | null>(null)
  // A guest removed from the guest popup: the popup slides away first, and only then is the guest
  // taken out, so the popup does not slide away empty.
  const [removingGuestId, setRemovingGuestId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  // The form for a new guest sits over the picker, which stays open so the ticked guests survive.
  const canCreateGuest = useCanCreateGuest()
  const [registering, setRegistering] = useState(false)
  // The guest just registered, ticked in the picker once the reloaded guest list has it.
  const [newGuestId, setNewGuestId] = useState<string>()
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  // What is being sent: only a save shows the preloader on the check.
  const [sendingKind, setSendingKind] = useState<'save' | 'delete'>('save')
  const [submitError, setSubmitError] = useState<string>()
  const [serverProblem, setServerProblem] = useState<PeriodProblem>()
  // A request can outlive the flow (the popup was closed meanwhile): then it must not touch the UI.
  const alive = useRef(false)
  const sending = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const isChanged = !isSamePeriod(period, initial) || !isSameGuests(draftGuests, initialGuests)

  // Closes at once when nothing was changed, otherwise asks before the draft is thrown away.
  const cancel = () => {
    if (isChanged) setConfirmingCancel(true)
    else onClose()
  }

  // Own dates that do not fit the new period are reset, and the guest list says so.
  const changePeriod = (next: DraftPeriod) => {
    const { guests: kept, resetGuestIds: reset } = reconcileGuestDates(
      draftGuests,
      next.startDate,
      next.endDate,
    )
    setPeriod(next)
    setServerProblem(undefined)
    setSubmitError(undefined)
    if (reset.length > 0) setDraftGuests(kept)
    setResetGuestIds(reset)
  }

  const changeGuest = (changed: DraftGuest) => {
    setDraftGuests((current) =>
      current.map((guest) => (guest.guestId === changed.guestId ? changed : guest)),
    )
    // The note is about this guest no more.
    setResetGuestIds((current) => current.filter((id) => id !== changed.guestId))
    setSubmitError(undefined)
  }

  const removeGuest = (guestId: string) => {
    setDraftGuests((current) => current.filter((guest) => guest.guestId !== guestId))
    setResetGuestIds((current) => current.filter((id) => id !== guestId))
    setOpenGuestId(null)
    setSubmitError(undefined)
  }

  // Shows a failure the whole app does not handle: where the user can fix it.
  const showFailure = (failure: Failure) => {
    const described = describeFailure(failure)
    if (described.kind === 'period') {
      setServerProblem(described.problem)
    } else {
      setSubmitError(described.text)
    }
  }

  // Sends the save or the delete. One `sending` for both, so they never run together.
  const send = async (kind: 'save' | 'delete', action: () => Promise<SubmitResult>) => {
    // A ref, not the state: two taps before the next render must not send twice.
    if (sending.current) return
    sending.current = true
    setSendingKind(kind)
    setSubmitting(true)
    setSubmitError(undefined)

    const result = await action()

    if (result.status === 'saved') {
      // The wrapper has reported it, but a popup opened since is not ours to close.
      if (alive.current) onClose()
      return
    }

    sending.current = false
    // The flow may be gone (popup closed meanwhile): then there is no UI to update.
    if (!alive.current) return
    if (result.status === 'rejected') {
      setSubmitError(result.text)
    } else if (result.status === 'failed') {
      const handled = handleCommonFailure(result.failure, {
        networkToast: true,
        onForbiddenDismissed: onClose,
      })
      if (!handled) showFailure(result.failure)
    }
    setSubmitting(false)
  }

  const submit = () => send('save', () => onSubmit(period, draftGuests))

  // While an edited period is the loaded one, the rules the API checks only for a change are skipped.
  const periodIssue = periodIssueText(
    period,
    today,
    reservations,
    serverProblem,
    edit ? initial : undefined,
  )
  const timesChanged = !isSamePeriod(period, initial)
  const openGuest =
    openGuestId === null ? undefined : draftGuests.find((guest) => guest.guestId === openGuestId)

  return (
    <Page>
      <ModalNavbar
        title={texts.title}
        closeLabel="Avbryt"
        onClose={cancel}
        closeDisabled={submitting}
        confirm={{
          label: texts.confirmLabel,
          disabled: periodIssue !== undefined || (edit !== undefined && !isChanged) || submitting,
          busy: submitting && sendingKind === 'save',
          onClick: () => {
            void submit()
          },
        }}
      />
      <PeriodSection
        period={period}
        today={today}
        reservations={reservations}
        message={periodIssue}
        showQuickPicks={!edit}
        onChange={changePeriod}
      />
      {(edit?.checkIn || edit?.checkOut) && timesChanged && (
        <div role="status">
          <BlockFooter>Innsjekk og utsjekk beregnes på nytt</BlockFooter>
        </div>
      )}
      {edit && <CheckInOutSection checkIn={edit.checkIn} checkOut={edit.checkOut} today={today} />}
      <GuestsSection
        guests={guests}
        draftGuests={draftGuests}
        period={period}
        today={today}
        resetGuestIds={resetGuestIds}
        onDismissResetNote={() => {
          setResetGuestIds([])
        }}
        submitError={submitError}
        onOpenGuest={setOpenGuestId}
        onRemoveGuest={removeGuest}
        onAddGuest={() => {
          setPicking(true)
        }}
      />
      {edit && (
        <>
          {/* The same card button as "Fjern fra reservasjon" in the guest popup. */}
          <List strong inset>
            <ListButton
              link="#"
              color="red"
              title="Slett reservasjon"
              className={submitting ? 'disabled' : undefined}
              onClick={() => {
                if (!submitting) setConfirmingDelete(true)
              }}
            />
          </List>
          <BlockFooter>
            {edit.footer.map((line, index) => (
              <div key={index}>{line}</div>
            ))}
          </BlockFooter>
        </>
      )}
      <GuestPicker
        opened={picking}
        available={guestsToAdd(guests, draftGuests)}
        room={MAX_GUESTS - draftGuests.length}
        onAdd={(guestIds) => {
          setDraftGuests((current) => addGuests(current, guestIds))
          setPicking(false)
          setNewGuestId(undefined)
        }}
        onClose={() => {
          setPicking(false)
          setNewGuestId(undefined)
        }}
        onRegisterNew={
          canCreateGuest
            ? () => {
                setRegistering(true)
              }
            : undefined
        }
        newGuestId={newGuestId}
      />
      <NewGuestPopup
        opened={registering}
        onCreated={(guest) => {
          setNewGuestId(guest.id)
          setRegistering(false)
        }}
        onClose={() => {
          setRegistering(false)
        }}
      />
      <GuestDetail
        guest={guests.find((guest) => guest.id === openGuestId)}
        draftGuest={openGuest}
        period={period}
        today={today}
        canRemove={draftGuests.length > 1}
        onChange={changeGuest}
        closing={removingGuestId !== null}
        onRemove={() => {
          setRemovingGuestId(openGuestId)
        }}
        onClose={() => {
          if (removingGuestId !== null) removeGuest(removingGuestId)
          setRemovingGuestId(null)
          setOpenGuestId(null)
        }}
      />
      <Actions
        className="flow-actions"
        opened={confirmingCancel}
        onActionsClosed={() => {
          setConfirmingCancel(false)
        }}
      >
        <ActionsGroup>
          <ActionsLabel>
            <strong>{texts.cancelTitle}</strong>
            <span>{texts.cancelBody}</span>
          </ActionsLabel>
          <ActionsButton color="red" onClick={onClose}>
            Forkast
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton className="flow-actions-safe">Fortsett å redigere</ActionsButton>
        </ActionsGroup>
      </Actions>
      {edit && (
        <Actions
          className="flow-actions"
          opened={confirmingDelete}
          onActionsClosed={() => {
            setConfirmingDelete(false)
          }}
        >
          <ActionsGroup>
            <ActionsLabel>
              <strong>Slette reservasjonen?</strong>
              <span>Reservasjonen blir slettet.</span>
              {edit.deleteChangesStatistics && (
                <span>Statistikken endres, og det kan ikke angres.</span>
              )}
            </ActionsLabel>
            <ActionsButton
              color="red"
              onClick={() => {
                void send('delete', edit.onDelete)
              }}
            >
              Slett
            </ActionsButton>
          </ActionsGroup>
          <ActionsGroup>
            <ActionsButton className="flow-actions-safe">Behold reservasjonen</ActionsButton>
          </ActionsGroup>
        </Actions>
      )}
    </Page>
  )
}
