import { describe, expect, it } from 'vitest'
import {
  describeDeleteFailure,
  describeSaveFailure,
} from '@/features/reservations/api/error-texts.ts'
import type { Failure } from '@/shared/lib/api-error.ts'

const api = (status: number, code?: string): Failure => ({ kind: 'api', status, code })

describe('describeSaveFailure', () => {
  it.each(['OVERLAP', 'TOO_LONG', 'TOO_FAR_AHEAD', 'END_BEFORE_START'])(
    'marks %s as a period problem',
    (code) => {
      expect(describeSaveFailure(api(400, code), 'create')).toEqual({
        kind: 'period',
        problem: code,
      })
    },
  )

  it('treats a conflict as an overlap even without a readable body', () => {
    expect(describeSaveFailure(api(409), 'create')).toEqual({ kind: 'period', problem: 'OVERLAP' })
  })

  it('explains an unknown guest', () => {
    expect(describeSaveFailure(api(400, 'UNKNOWN_GUEST'), 'create')).toEqual({
      kind: 'inline',
      text: 'En av gjestene finnes ikke lenger. Fjern gjesten og prøv igjen.',
    })
  })

  it('asks to try again later when the service is busy', () => {
    const busy = { kind: 'inline', text: 'Tjenesten er opptatt. Prøv igjen om litt.' }
    expect(describeSaveFailure(api(503, 'TEMPORARILY_UNAVAILABLE'), 'create')).toEqual(busy)
    expect(describeSaveFailure(api(503), 'create')).toEqual(busy)
  })

  it.each([api(400, 'NO_GUESTS'), { kind: 'network' } as Failure])(
    'uses the general text for other failures (%j)',
    (failure) => {
      expect(describeSaveFailure(failure, 'create')).toEqual({
        kind: 'inline',
        text: 'Kunne ikke opprette reservasjonen. Prøv igjen.',
      })
    },
  )
})

describe('describeSaveFailure for an edit', () => {
  it('uses the edit text for other failures', () => {
    expect(describeSaveFailure(api(500), 'edit')).toEqual({
      kind: 'inline',
      text: 'Kunne ikke lagre endringene. Prøv igjen.',
    })
    expect(describeSaveFailure({ kind: 'network' }, 'edit')).toEqual({
      kind: 'inline',
      text: 'Kunne ikke lagre endringene. Prøv igjen.',
    })
  })

  it.each([api(400, 'INVALID_STAY'), api(400, 'NO_GUESTS'), api(413), api(415)])(
    'falls back to an inline text (%j)',
    (failure) => {
      expect(describeSaveFailure(failure, 'edit')).toMatchObject({ kind: 'inline' })
    },
  )

  it('explains an invalid guest stay', () => {
    expect(describeSaveFailure(api(400, 'INVALID_STAY'), 'edit')).toEqual({
      kind: 'inline',
      text: 'Datoene til en av gjestene passer ikke med perioden. Sjekk datoene og prøv igjen.',
    })
  })

  it('still maps period problems', () => {
    expect(describeSaveFailure(api(409, 'OVERLAP'), 'edit')).toEqual({
      kind: 'period',
      problem: 'OVERLAP',
    })
  })
})

describe('describeDeleteFailure', () => {
  it('counts a missing reservation as gone', () => {
    expect(describeDeleteFailure(api(404))).toEqual({ kind: 'gone' })
  })

  it('reports a version conflict', () => {
    expect(describeDeleteFailure(api(412, 'VERSION_MISMATCH'))).toEqual({ kind: 'conflict' })
  })

  it('asks to try again later when the service is busy', () => {
    expect(describeDeleteFailure(api(503))).toEqual({
      kind: 'inline',
      text: 'Tjenesten er opptatt. Prøv igjen om litt.',
    })
  })

  it.each([api(500), { kind: 'network' } as Failure])('uses a general text (%j)', (failure) => {
    expect(describeDeleteFailure(failure)).toEqual({
      kind: 'inline',
      text: 'Kunne ikke slette reservasjonen. Prøv igjen.',
    })
  })
})
