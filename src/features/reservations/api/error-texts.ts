import type { Failure } from '@/shared/lib/api-error.ts'

/** Problems with the chosen period. They are fixed in the period section. */
export type PeriodProblem = 'END_BEFORE_START' | 'TOO_LONG' | 'TOO_FAR_AHEAD' | 'OVERLAP'

export const periodProblemTexts: Record<PeriodProblem, string> = {
  END_BEFORE_START: 'Sluttdatoen må være etter startdatoen.',
  TOO_LONG: 'Et opphold kan ikke være lengre enn 60 netter.',
  TOO_FAR_AHEAD: 'Du kan ikke reservere mer enn 2 år fram i tid.',
  OVERLAP: 'Perioden overlapper en annen reservasjon. Velg andre datoer.',
}

/**
 * What a failed create or edit shows, for a failure that is not handled for the whole app
 * (session, no access, no network: see `handleCommonFailure`).
 */
export type SaveFailure =
  /** Fixed in the period section. */
  | { kind: 'period'; problem: PeriodProblem }
  /** Shown inline under the guest list. */
  | { kind: 'inline'; text: string }

const generalTexts = {
  create: 'Kunne ikke opprette reservasjonen. Prøv igjen.',
  edit: 'Kunne ikke lagre endringene. Prøv igjen.',
}

const periodCodes: Record<string, PeriodProblem> = {
  OVERLAP: 'OVERLAP',
  TOO_LONG: 'TOO_LONG',
  TOO_FAR_AHEAD: 'TOO_FAR_AHEAD',
  END_BEFORE_START: 'END_BEFORE_START',
}

const busyText = 'Tjenesten er opptatt. Prøv igjen om litt.'

const inlineTexts: Record<string, string> = {
  UNKNOWN_GUEST: 'En av gjestene finnes ikke lenger. Fjern gjesten og prøv igjen.',
  INVALID_STAY: 'Datoene til en av gjestene passer ikke med perioden. Sjekk datoene og prøv igjen.',
  TEMPORARILY_UNAVAILABLE: busyText,
}

/**
 * Maps a failed create or edit request to what the UI shows. Never uses `ApiError.message`. A 412
 * and a 404 of an edit are not here: the edit wrapper reads `failure.status` before the form.
 */
export function describeSaveFailure(failure: Failure, mode: 'create' | 'edit'): SaveFailure {
  const generalText = generalTexts[mode]
  if (failure.kind !== 'api') return { kind: 'inline', text: generalText }

  // A 409 is an overlap, also when the body could not be read.
  const problem = failure.code
    ? periodCodes[failure.code]
    : failure.status === 409
      ? 'OVERLAP'
      : undefined
  if (problem) return { kind: 'period', problem }

  const text =
    (failure.code && inlineTexts[failure.code]) || (failure.status === 503 ? busyText : generalText)
  return { kind: 'inline', text }
}

/** What a failed delete means: already gone (counts as deleted), changed by someone else, or a text. */
export type DeleteFailure =
  | { kind: 'gone' }
  | { kind: 'conflict' }
  | { kind: 'inline'; text: string }

/** Maps a failed delete request to what the UI does. Never uses `ApiError.message`. */
export function describeDeleteFailure(failure: Failure): DeleteFailure {
  if (failure.kind === 'api') {
    if (failure.status === 404) return { kind: 'gone' }
    if (failure.status === 412) return { kind: 'conflict' }
    if (failure.status === 503) return { kind: 'inline', text: busyText }
  }
  return { kind: 'inline', text: 'Kunne ikke slette reservasjonen. Prøv igjen.' }
}

/** What a failed guest registration shows: under the email field, or in a line under the form. */
export type GuestCreateFailure = { kind: 'email' | 'inline'; text: string }

const guestCreateTexts = {
  emailInUse: 'Denne e-postadressen brukes av en annen gjest.',
  invalid: 'Ugyldig verdi. Sjekk feltene og prøv igjen.',
  general: 'Kunne ikke registrere gjesten. Prøv igjen.',
}

/**
 * Maps a failed guest registration, which is not handled for the whole app, to what the UI shows.
 * Never uses `ApiError.message`. A 409 on this request is the email, also when the body could not
 * be read.
 */
export function describeGuestCreateFailure(failure: Failure): GuestCreateFailure {
  const inline = (text: string): GuestCreateFailure => ({ kind: 'inline', text })
  if (failure.kind !== 'api') return inline(guestCreateTexts.general)

  const { status, code } = failure
  if (code === 'EMAIL_IN_USE' || status === 409) {
    return { kind: 'email', text: guestCreateTexts.emailInUse }
  }
  if (code === 'INVALID_REQUEST' || status === 400) return inline(guestCreateTexts.invalid)
  if (status === 503) return inline(busyText)
  return inline(guestCreateTexts.general)
}
