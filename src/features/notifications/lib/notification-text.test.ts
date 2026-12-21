import { describe, expect, it } from 'vitest'
import specText from '../../../../openapi/cabin-visits.json?raw'
import {
  notificationDetail,
  notificationSubtitle,
  notificationTitle,
} from '@/features/notifications/lib/notification-text.ts'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import { notification } from '@/test/notification.ts'

// Every code with the title when open, when resolved, and the noun of its count. This pins the
// table, so a changed title is a visible change in review.
const EXPECTED: [AppNotification['code'], string, string, string][] = [
  [
    'JLR_APPROVAL_REQUIRED',
    'JLR-innlogging må godkjennes',
    'JLR-innloggingen er avsluttet',
    'forekomster',
  ],
  ['JLR_AUTH_FAILED', 'Innlogging til JLR feilet', 'Innlogging til JLR fungerer igjen', 'forsøk'],
  ['JLR_REQUEST_FAILED', 'Henting fra JLR feilet', 'Henting fra JLR fungerer igjen', 'forsøk'],
  ['PLACE_LOOKUP_FAILED', 'Stedsoppslag feilet for en tur', 'Stedet for turen er funnet', 'forsøk'],
  ['PLACE_MISSING', 'Tur mangler by', 'Turen har fått by', 'forsøk'],
  ['FETCH_FAILED', 'Henting av bilturer feilet', 'Bilturer hentes igjen', 'forsøk'],
  [
    'CALENDAR_PUSH_FAILED',
    'Kalenderen er ikke oppdatert',
    'Kalenderoppdateringen trenger ikke oppfølging lenger',
    'forsøk',
  ],
  [
    'CALENDAR_EVENT_LOST',
    'Kalenderen avviker fra reservasjonen',
    'Kalenderavviket er avsluttet',
    'forekomster',
  ],
  [
    'CALENDAR_EVENT_NOT_CREATABLE',
    'Kalenderhendelsen kan ikke opprettes',
    'Kalenderhendelsen er i orden igjen',
    'forekomster',
  ],
  [
    'CALENDAR_OUTBOX_STUCK',
    'Kalenderkøen står fast',
    'Kalenderkøen går igjennom igjen',
    'forekomster',
  ],
  [
    'SENSOR_FETCH_FAILED',
    'Kunne ikke hente data fra inn-/utsjekkssensoren',
    'Inn-/utsjekkssensoren henter data igjen',
    'forsøk',
  ],
  [
    'CHECK_IN_OUT_FAILED',
    'Kunne ikke beregne inn-/utsjekk',
    'Inn-/utsjekk er i orden igjen',
    'forsøk',
  ],
  [
    'SKI_RIDE_STATS_AUTH_FAILED',
    'Innlogging til skistatistikk feilet',
    'Innlogging til skistatistikk fungerer igjen',
    'forsøk',
  ],
  [
    'SKI_RIDE_STATS_REQUEST_FAILED',
    'Skistatistikk-tjenesten svarte med feil',
    'Skistatistikk-tjenesten svarer igjen',
    'forsøk',
  ],
  [
    'SKI_RIDE_STATS_FETCH_FAILED',
    'Uventet feil ved henting av skistatistikk',
    'Henting av skistatistikk fungerer igjen',
    'forsøk',
  ],
  [
    'SKI_RIDE_STATS_SEASONS_FAILED',
    'Kunne ikke oppdatere skisesongene',
    'Skisesongene er oppdatert',
    'forsøk',
  ],
  ['SKI_RIDE_STATS_NEW', 'Ny skistatistikk', 'Ny skistatistikk', 'forekomster'],
]

// Today is 2026-12-20 (Oslo).
const TODAY = '2026-12-20'

describe('notificationTitle', () => {
  it('covers every code of the API spec, so a new backend code fails here until it has a title', () => {
    const spec = JSON.parse(specText) as {
      components: {
        schemas: { NotificationResponse: { properties: { code: { enum: string[] } } } }
      }
    }

    expect(EXPECTED.map(([code]) => code).toSorted((a, b) => a.localeCompare(b))).toEqual(
      spec.components.schemas.NotificationResponse.properties.code.enum.toSorted((a, b) =>
        a.localeCompare(b),
      ),
    )
  })

  it.each(EXPECTED)('writes the titles of %s', (code, open, resolved) => {
    expect(notificationTitle(notification({ code, message: 'server text' }))).toBe(open)
    expect(
      notificationTitle(notification({ code, status: 'RESOLVED', message: 'server text' })),
    ).toBe(resolved)
  })

  it('does not give two different resolved problems the same title when they can sit side by side', () => {
    const resolved = (code: AppNotification['code']) =>
      notificationTitle(notification({ code, status: 'RESOLVED' }))

    expect(resolved('SKI_RIDE_STATS_REQUEST_FAILED')).not.toBe(
      resolved('SKI_RIDE_STATS_FETCH_FAILED'),
    )
  })

  it('shows the server message for a code it does not know, never the code', () => {
    const unknown = notification({
      code: 'SOMETHING_NEW' as AppNotification['code'],
      message: 'Noe nytt',
    })

    expect(notificationTitle(unknown)).toBe('Noe nytt')
  })
})

describe('notificationDetail', () => {
  it('writes the time of the last occurrence for a problem that happened once', () => {
    const item = notification({ lastOccurredTime: '2026-12-20T09:32:00Z' })

    expect(notificationDetail(item, TODAY)).toBe('I dag 10:32')
  })

  it('puts the count in front when it is more than one, with the noun of the code', () => {
    const retried = notification({
      code: 'CALENDAR_PUSH_FAILED',
      occurrenceCount: 3,
      lastOccurredTime: '2026-12-20T09:32:00Z',
    })
    const stuck = notification({
      code: 'CALENDAR_OUTBOX_STUCK',
      occurrenceCount: 2,
      lastOccurredTime: '2026-12-19T09:32:00Z',
    })

    expect(notificationDetail(retried, TODAY)).toBe('3 forsøk, i dag 10:32')
    expect(notificationDetail(stuck, TODAY)).toBe('2 forekomster, i går 10:32')
  })

  it.each(EXPECTED)('counts %s in the noun of its code', (code, _open, _resolved, noun) => {
    const item = notification({
      code,
      occurrenceCount: 2,
      lastOccurredTime: '2026-12-20T09:32:00Z',
    })

    expect(notificationDetail(item, TODAY)).toBe(`2 ${noun}, i dag 10:32`)
  })

  it('falls back to "forekomster" for an unknown code', () => {
    const item = notification({
      code: 'SOMETHING_NEW' as AppNotification['code'],
      occurrenceCount: 2,
      lastOccurredTime: '2026-12-20T09:32:00Z',
    })

    expect(notificationDetail(item, TODAY)).toBe('2 forekomster, i dag 10:32')
  })

  it('writes when a resolved problem was resolved, without the count', () => {
    const item = notification({
      status: 'RESOLVED',
      occurrenceCount: 4,
      resolvedTime: '2026-12-19T17:05:00Z',
    })

    expect(notificationDetail(item, TODAY)).toBe('Løst i går 18:05')
  })

  it('writes only "Løst" when a resolved problem has no resolved time', () => {
    // The last occurrence is not the time it was resolved, so it is not used in its place.
    const item = notification({
      status: 'RESOLVED',
      resolvedTime: null,
      lastOccurredTime: '2026-12-20T09:32:00Z',
    })

    expect(notificationDetail(item, TODAY)).toBe('Løst')
  })

  it('writes an older date as a date', () => {
    const item = notification({ lastOccurredTime: '2026-12-04T08:32:00Z' })

    expect(notificationDetail(item, TODAY)).toBe('fre 4. des. 09:32')
  })
})

describe('notificationSubtitle', () => {
  const subtitle = (overrides: Partial<AppNotification>) =>
    notificationSubtitle(notification(overrides))

  it('gives the part of the system and where an open problem stands, by severity', () => {
    const jaguar = { code: 'JLR_REQUEST_FAILED', category: 'TECHNICAL', status: 'OPEN' } as const
    expect(subtitle({ ...jaguar, severity: 'ERROR' })).toBe('Jaguar, åpen feil')
    expect(subtitle({ ...jaguar, severity: 'WARN' })).toBe('Jaguar, åpen advarsel')
    expect(subtitle({ ...jaguar, severity: 'INFO' })).toBe('Jaguar, åpen')
  })

  it('says "løst" for a resolved problem, whatever its severity', () => {
    expect(
      subtitle({
        code: 'CALENDAR_PUSH_FAILED',
        category: 'TECHNICAL',
        status: 'RESOLVED',
        severity: 'ERROR',
      }),
    ).toBe('Kalender, løst')
  })

  it('gives only the part of the system for a message to people', () => {
    expect(
      subtitle({
        code: 'SKI_RIDE_STATS_NEW',
        category: 'FUNCTIONAL',
        status: 'OPEN',
        severity: 'INFO',
      }),
    ).toBe('Skistatistikk')
  })

  it('gives only the status, with a capital, for a technical code it does not know', () => {
    const unknown = {
      code: 'SOMETHING_NEW' as AppNotification['code'],
      category: 'TECHNICAL',
    } as const
    expect(subtitle({ ...unknown, status: 'OPEN', severity: 'ERROR' })).toBe('Åpen feil')
    expect(subtitle({ ...unknown, status: 'RESOLVED', severity: 'ERROR' })).toBe('Løst')
  })

  it('gives nothing for a message with a code it does not know', () => {
    expect(
      subtitle({ code: 'SOMETHING_NEW' as AppNotification['code'], category: 'FUNCTIONAL' }),
    ).toBe('')
  })
})
