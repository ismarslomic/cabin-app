import {
  Actions,
  ActionsButton,
  ActionsGroup,
  ActionsLabel,
  Block,
  List,
  ListInput,
  Page,
  Popup,
} from 'framework7-react'
import { useEffect, useRef, useState } from 'react'
import { describeGuestCreateFailure } from '@/features/reservations/api/error-texts.ts'
import { createGuest } from '@/features/reservations/api/guests-api.ts'
import type { Guest, GuestCreate } from '@/features/reservations/api/types.ts'
import '@/features/reservations/components/NewGuestPopup.css'
import '@/features/reservations/components/NewReservationPopup.css'
import { classifyFailure } from '@/shared/lib/api-error.ts'
import { birthYearErrorMessage, parseBirthYear } from '@/shared/lib/birth-year.ts'
import { isEmail } from '@/shared/lib/email.ts'
import { genderLabels, roleLabels } from '@/shared/lib/person-labels.ts'
import { handleCommonFailure } from '@/shared/ui/failure-feedback.ts'
import ModalNavbar from '@/shared/ui/ModalNavbar.tsx'

type Gender = GuestCreate['gender']
type Role = NonNullable<GuestCreate['role']>

const MAX_NAME_LENGTH = 20
const DEFAULT_ROLE: Role = 'GUEST_USER'
// The role options, the default first; the API has no "no access" option here.
const ROLE_ORDER: Role[] = ['GUEST_USER', 'FAMILY_USER', 'ADMIN']

interface FormProps {
  onCreated: (guest: Guest) => void
  onClose: () => void
}

// The fields of a new guest. Nothing is sent until the check is tapped.
function NewGuestForm({ onCreated, onClose }: FormProps) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [birthYear, setBirthYear] = useState('')
  const [gender, setGender] = useState<Gender | ''>('')
  const [email, setEmail] = useState('')
  const [isFamily, setIsFamily] = useState(false)
  const [role, setRole] = useState<Role>(DEFAULT_ROLE)
  const [saving, setSaving] = useState(false)
  const [emailTaken, setEmailTaken] = useState<string>()
  const [error, setError] = useState<string>()
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  // A request can outlive the popup (closed meanwhile): then it must not touch the UI.
  const alive = useRef(false)
  const sending = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const year = parseBirthYear(birthYear)
  const yearInvalid = birthYear !== '' && year === null
  const emailText = email.trim()
  const emailInvalid = emailText !== '' && !isEmail(emailText)
  const emailMessage = emailTaken ?? (emailInvalid ? 'Skriv en gyldig e-postadresse' : undefined)
  const valid =
    firstName.trim() !== '' &&
    firstName.trim().length <= MAX_NAME_LENGTH &&
    lastName.trim() !== '' &&
    lastName.trim().length <= MAX_NAME_LENGTH &&
    year !== null &&
    gender !== '' &&
    !emailInvalid
  const isChanged =
    firstName.trim() !== '' ||
    lastName.trim() !== '' ||
    birthYear.trim() !== '' ||
    gender !== '' ||
    emailText !== '' ||
    isFamily ||
    role !== DEFAULT_ROLE

  // Closes at once when nothing was typed, otherwise asks before the guest is thrown away.
  const cancel = () => {
    if (isChanged) setConfirmingCancel(true)
    else onClose()
  }

  const save = async () => {
    if (!valid) return
    // A ref, not the state: two taps before the next render must not send twice.
    if (sending.current) return
    sending.current = true
    setSaving(true)
    setError(undefined)
    let guest: Guest
    try {
      guest = await createGuest({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        birthYear: year,
        gender,
        ...(emailText !== '' && { email: emailText }),
        isFamily,
        role,
      })
    } catch (e) {
      sending.current = false
      const failure = classifyFailure(e)
      if (handleCommonFailure(failure, { networkToast: true, onForbiddenDismissed: onClose })) {
        if (alive.current) setSaving(false)
        return
      }
      if (!alive.current) return
      const described = describeGuestCreateFailure(failure)
      if (described.kind === 'email') setEmailTaken(described.text)
      else setError(described.text)
      setSaving(false)
      return
    }
    // The guest exists. The popup that was opened since is not ours to close.
    if (alive.current) onCreated(guest)
  }

  return (
    <Page>
      <ModalNavbar
        title="Registrer ny gjest"
        closeLabel="Avbryt"
        onClose={cancel}
        closeDisabled={saving}
        confirm={{
          label: 'Registrer gjest',
          disabled: !valid,
          busy: saving,
          onClick: () => {
            void save()
          },
        }}
      />
      <List strongIos dividersIos insetIos>
        <ListInput
          inputId="new-guest-first-name"
          placeholder="Ola"
          type="text"
          required
          autocomplete="off"
          maxlength={MAX_NAME_LENGTH}
          value={firstName}
          onInput={(e) => {
            setFirstName((e.target as HTMLInputElement).value)
          }}
        >
          <label slot="label" htmlFor="new-guest-first-name">
            Fornavn
          </label>
        </ListInput>
        <ListInput
          inputId="new-guest-last-name"
          placeholder="Nordmann"
          type="text"
          required
          autocomplete="off"
          maxlength={MAX_NAME_LENGTH}
          value={lastName}
          onInput={(e) => {
            setLastName((e.target as HTMLInputElement).value)
          }}
        >
          <label slot="label" htmlFor="new-guest-last-name">
            Etternavn
          </label>
        </ListInput>
        <ListInput
          inputId="new-guest-birth-year"
          placeholder="ÅÅÅÅ"
          type="text"
          required
          inputmode="numeric"
          value={birthYear}
          errorMessageForce={yearInvalid}
          errorMessage={birthYearErrorMessage()}
          onInput={(e) => {
            setBirthYear((e.target as HTMLInputElement).value)
          }}
        >
          <label slot="label" htmlFor="new-guest-birth-year">
            Fødselsår
          </label>
        </ListInput>
        <ListInput
          inputId="new-guest-gender"
          required
          type="select"
          value={gender}
          onChange={(e) => {
            setGender((e.target as HTMLSelectElement).value as Gender | '')
          }}
        >
          <label slot="label" htmlFor="new-guest-gender">
            Kjønn
          </label>
          <option value="">Velg kjønn</option>
          {(Object.keys(genderLabels) as Gender[]).map((value) => (
            <option key={value} value={value}>
              {genderLabels[value]}
            </option>
          ))}
        </ListInput>
        <ListInput
          inputId="new-guest-email"
          placeholder="navn@eksempel.no"
          type="email"
          autocomplete="off"
          value={email}
          info="Uten e-post kan gjesten ikke logge inn."
          errorMessageForce={emailMessage !== undefined}
          errorMessage={emailMessage}
          onInput={(e) => {
            setEmail((e.target as HTMLInputElement).value)
            setEmailTaken(undefined)
          }}
        >
          <label slot="label" htmlFor="new-guest-email">
            E-post
          </label>
        </ListInput>
        <ListInput
          inputId="new-guest-family"
          type="select"
          value={isFamily ? 'yes' : 'no'}
          onChange={(e) => {
            setIsFamily((e.target as HTMLSelectElement).value === 'yes')
          }}
        >
          <label slot="label" htmlFor="new-guest-family">
            Tilhører familien
          </label>
          <option value="no">Nei</option>
          <option value="yes">Ja</option>
        </ListInput>
        <ListInput
          inputId="new-guest-role"
          type="select"
          value={role}
          onChange={(e) => {
            setRole((e.target as HTMLSelectElement).value as Role)
          }}
        >
          <label slot="label" htmlFor="new-guest-role">
            Rolle
          </label>
          {ROLE_ORDER.map((value) => (
            <option key={value} value={value}>
              {roleLabels[value]}
            </option>
          ))}
        </ListInput>
      </List>
      {error && (
        <div role="alert">
          <Block className="text-color-red">{error}</Block>
        </div>
      )}
      <Actions
        className="flow-actions"
        opened={confirmingCancel}
        onActionsClosed={() => {
          setConfirmingCancel(false)
        }}
      >
        <ActionsGroup>
          <ActionsLabel>
            <strong>Forkast gjesten?</strong>
            <span>Det du har fylt ut blir ikke lagret.</span>
          </ActionsLabel>
          <ActionsButton color="red" onClick={onClose}>
            Forkast
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton className="flow-actions-safe">Fortsett å redigere</ActionsButton>
        </ActionsGroup>
      </Actions>
    </Page>
  )
}

interface NewGuestPopupProps {
  opened: boolean
  /** The guest was registered; the parent closes the popup. */
  onCreated: (guest: Guest) => void
  onClose: () => void
}

// The form for a new guest, in a popup over the reservation popup. Only the X closes it: swipe-to-
// close and a tap on the backdrop would throw the input away without asking.
export default function NewGuestPopup({ opened, onCreated, onClose }: NewGuestPopupProps) {
  // Framework7 renders a popup's content also while it is closed. The form is mounted when the
  // popup opens and removed when it has closed, so every opening starts empty.
  const [mounted, setMounted] = useState(false)
  if (opened && !mounted) setMounted(true)

  return (
    <Popup
      className="new-guest-popup"
      opened={opened}
      swipeToClose={false}
      closeByBackdropClick={false}
      onPopupClosed={() => {
        setMounted(false)
        // Closed by something other than the parent (such as a route change): tell the parent.
        if (opened) onClose()
      }}
    >
      {mounted && <NewGuestForm onCreated={onCreated} onClose={onClose} />}
    </Popup>
  )
}
