import type { AppNotification } from '@/features/notifications/api/types.ts'
import { formatInstant } from '@/shared/lib/times.ts'

type Code = AppNotification['code']

interface CodeText {
  /** While the problem is there. */
  open: string
  /** When the backend saw it was gone (a state, not a claim about how it was fixed). */
  resolved: string
  /** What an occurrence is: a retry of a job ("forsøk"), or a time it happened ("forekomster"). */
  noun: 'forsøk' | 'forekomster'
}

// Short Norwegian titles per backend code (the code is the contract, the `message` is for humans).
// A resolved title is a state because `resolve` also runs when the cause is gone for another
// reason, such as a deleted reservation or a denied JLR approval.
const TEXTS: Record<Code, CodeText> = {
  JLR_APPROVAL_REQUIRED: {
    open: 'JLR-innlogging må godkjennes',
    resolved: 'JLR-innloggingen er avsluttet',
    noun: 'forekomster',
  },
  JLR_AUTH_FAILED: {
    open: 'Innlogging til JLR feilet',
    resolved: 'Innlogging til JLR fungerer igjen',
    noun: 'forsøk',
  },
  JLR_REQUEST_FAILED: {
    open: 'Henting fra JLR feilet',
    resolved: 'Henting fra JLR fungerer igjen',
    noun: 'forsøk',
  },
  FETCH_FAILED: {
    open: 'Henting av bilturer feilet',
    resolved: 'Bilturer hentes igjen',
    noun: 'forsøk',
  },
  PLACE_LOOKUP_FAILED: {
    open: 'Stedsoppslag feilet for en tur',
    resolved: 'Stedet for turen er funnet',
    noun: 'forsøk',
  },
  PLACE_MISSING: {
    open: 'Tur mangler by',
    resolved: 'Turen har fått by',
    noun: 'forsøk',
  },
  CALENDAR_PUSH_FAILED: {
    open: 'Kalenderen er ikke oppdatert',
    resolved: 'Kalenderoppdateringen trenger ikke oppfølging lenger',
    noun: 'forsøk',
  },
  CALENDAR_EVENT_LOST: {
    open: 'Kalenderen avviker fra reservasjonen',
    resolved: 'Kalenderavviket er avsluttet',
    noun: 'forekomster',
  },
  CALENDAR_EVENT_NOT_CREATABLE: {
    open: 'Kalenderhendelsen kan ikke opprettes',
    resolved: 'Kalenderhendelsen er i orden igjen',
    noun: 'forekomster',
  },
  CALENDAR_OUTBOX_STUCK: {
    open: 'Kalenderkøen står fast',
    resolved: 'Kalenderkøen går igjennom igjen',
    noun: 'forekomster',
  },
  SENSOR_FETCH_FAILED: {
    open: 'Kunne ikke hente data fra inn-/utsjekkssensoren',
    resolved: 'Inn-/utsjekkssensoren henter data igjen',
    noun: 'forsøk',
  },
  CHECK_IN_OUT_FAILED: {
    open: 'Kunne ikke beregne inn-/utsjekk',
    resolved: 'Inn-/utsjekk er i orden igjen',
    noun: 'forsøk',
  },
  SKI_RIDE_STATS_AUTH_FAILED: {
    open: 'Innlogging til skistatistikk feilet',
    resolved: 'Innlogging til skistatistikk fungerer igjen',
    noun: 'forsøk',
  },
  SKI_RIDE_STATS_REQUEST_FAILED: {
    open: 'Skistatistikk-tjenesten svarte med feil',
    resolved: 'Skistatistikk-tjenesten svarer igjen',
    noun: 'forsøk',
  },
  SKI_RIDE_STATS_FETCH_FAILED: {
    open: 'Uventet feil ved henting av skistatistikk',
    resolved: 'Henting av skistatistikk fungerer igjen',
    noun: 'forsøk',
  },
  SKI_RIDE_STATS_SEASONS_FAILED: {
    open: 'Kunne ikke oppdatere skisesongene',
    resolved: 'Skisesongene er oppdatert',
    noun: 'forsøk',
  },
  // A message: always open, and its count is always 1.
  SKI_RIDE_STATS_NEW: {
    open: 'Ny skistatistikk',
    resolved: 'Ny skistatistikk',
    noun: 'forekomster',
  },
}

/**
 * The short title of a notification, from its code and whether it is resolved. A code this app
 * does not know yet (a newer backend) shows the server `message`, never the raw code.
 *
 * @example
 * notificationTitle({ code: 'CALENDAR_PUSH_FAILED', status: 'OPEN', message: '…' })
 * // 'Kalenderen er ikke oppdatert'
 */
export function notificationTitle(
  notification: Pick<AppNotification, 'code' | 'status' | 'message'>,
): string {
  // The table covers the codes of this spec; the answer may hold a newer one.
  const text = TEXTS[notification.code] as CodeText | undefined
  if (!text) return notification.message
  return notification.status === 'RESOLVED' ? text.resolved : text.open
}

/**
 * The line under the title. An open notification gives the time of its last occurrence, with the
 * count in front when it happened more than once; a resolved one gives when it was resolved (just
 * "Løst" if the API sent no time: the last occurrence is not the time it was resolved).
 *
 * @example
 * notificationDetail(
 *   { code: 'CALENDAR_PUSH_FAILED', status: 'OPEN', occurrenceCount: 3, lastOccurredTime: '2026-12-20T09:32:00Z', resolvedTime: null },
 *   '2026-12-20',
 * ) // '3 forsøk, i dag 10:32'
 */
export function notificationDetail(
  notification: Pick<
    AppNotification,
    'code' | 'status' | 'occurrenceCount' | 'lastOccurredTime' | 'resolvedTime'
  >,
  today: string,
): string {
  if (notification.status === 'RESOLVED') {
    return notification.resolvedTime
      ? `Løst ${formatInstant(notification.resolvedTime, today, { inSentence: true })}`
      : 'Løst'
  }
  if (notification.occurrenceCount <= 1) return formatInstant(notification.lastOccurredTime, today)
  // The time continues the count, so its day word has no capital: "3 forsøk, i dag 10:32".
  const when = formatInstant(notification.lastOccurredTime, today, { inSentence: true })
  const text = TEXTS[notification.code] as CodeText | undefined
  return `${notification.occurrenceCount} ${text?.noun ?? 'forekomster'}, ${when}`
}
