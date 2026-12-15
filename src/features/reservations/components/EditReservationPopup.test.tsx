import { act, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetGuestsCache } from '@/features/reservations/api/guests-api.ts'
import { useOnReservationsChanged } from '@/features/reservations/events/reservations-changed.ts'
import EditReservationPopup from '@/features/reservations/components/EditReservationPopup.tsx'
import { reloadForLogin } from '@/shared/lib/http.ts'
import { NETWORK_TEXT, NO_ACCESS_TEXT, resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { renderWithF7 } from '@/test/render-f7.tsx'
import { reservationList } from '@/test/reservation-list.ts'

vi.mock('@/shared/lib/http.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/http.ts')>()),
  reloadForLogin: vi.fn(() => true),
}))

const fetchMock = vi.fn()

const guest = (id: string, firstName: string, isFamily = true) => ({
  id,
  firstName,
  lastName: 'Test',
  isFamily,
})
const allGuests = [guest('kari', 'Kari'), guest('ola', 'Ola'), guest('per', 'Per', false)]

// A legacy instant on purpose: seconds, which `HH:mm` fields cannot show. The API gives every guest
// a stay: unless a test sets `guests`, both follow the reservation (its first and last UTC day), so
// override `startDate` / `endDate` together with `startTime` / `endTime`.
const stored = (overrides: Record<string, unknown> = {}) => {
  const reservation = {
    id: '_r1',
    version: 3,
    startTime: '2026-12-04T15:00:30Z',
    endTime: '2026-12-06T12:00:00Z',
    startDate: '2026-12-04',
    endDate: '2026-12-06',
    status: 'UPCOMING',
    createdTime: '2026-06-01T09:15:00Z',
    createdBy: 'kari',
    ...overrides,
  }
  const stay = { stayStartDate: reservation.startDate, stayEndDate: reservation.endDate }
  return {
    guests: [
      { guestId: 'ola', firstName: 'Ola', lastName: 'Test', ...stay },
      { guestId: 'kari', firstName: 'Kari', lastName: 'Test', ...stay },
    ],
    ...reservation,
  }
}

const apiError = (status: number, code = 'X') =>
  Promise.resolve(Response.json({ code, message: 'English' }, { status }))

interface Stub {
  reservation?: () => Promise<Response>
  others?: unknown[]
  put?: (body: unknown) => Promise<Response>
  del?: (url: string) => Promise<Response>
}

function stub({
  reservation = () => Promise.resolve(Response.json(stored())),
  others = [],
  put = () => Promise.resolve(Response.json(stored())),
  del = () => Promise.resolve(new Response(null, { status: 204 })),
}: Stub = {}) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url === '/api/reservations/_r1' && init?.method === 'PUT') {
      return put(JSON.parse(init.body as string))
    }
    if (url.startsWith('/api/reservations/_r1?') && init?.method === 'DELETE') return del(url)
    if (url === '/api/reservations/_r1') return reservation()
    if (url.startsWith('/api/reservations?'))
      return Promise.resolve(Response.json(reservationList({ next: others })))
    if (url === '/api/guests') return Promise.resolve(Response.json(allGuests))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
}

function renderPopup() {
  const onChanged = vi.fn()
  const onClose = vi.fn()
  // What the rest of the app hears: the pages that show reservations refetch on it.
  const notified = vi.fn()
  renderHook(() => {
    useOnReservationsChanged(notified)
  })
  const { unmount } = renderWithF7(
    <EditReservationPopup opened reservationId="_r1" onChanged={onChanged} onClose={onClose} />,
  )
  return { onChanged, onClose, notified, unmount }
}

const putBodies = () =>
  fetchMock.mock.calls
    .filter((call) => (call[1] as RequestInit | undefined)?.method === 'PUT')
    .map((call) => JSON.parse((call[1] as RequestInit).body as string) as Record<string, unknown>)

type User = ReturnType<typeof userEvent.setup>

async function loaded() {
  await screen.findByText(/^Gjester \(\d+\)$/)
}

async function removeGuest(user: User, name: string) {
  const row = screen.getByText(name).closest('li') as HTMLElement
  await user.click(within(row).getByRole('link', { name: 'Fjern gjest' }))
}

async function changeArrival(user: User, time: string) {
  const arrival = screen.getByLabelText('Ankomst kl.')
  await user.clear(arrival)
  await user.type(arrival, time)
}

const save = () => screen.getByRole('link', { name: 'Lagre' })

describe('EditReservationPopup', () => {
  beforeEach(() => {
    // Monday 2026-11-23.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-23T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    fetchMock.mockReset()
    resetGuestsCache()
    resetFailureFeedback()
    vi.mocked(reloadForLogin).mockReset().mockReturnValue(true)
    // A test may set it (jsdom has none); it must not leak into the next test.
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    // A dialog that a test left open would keep the next one from opening.
    f7.dialog.close()
    document.querySelectorAll('.dialog, .dialog-backdrop').forEach((node) => {
      node.remove()
    })
  })

  describe('loading and showing', () => {
    it('loads the reservation by id and fills the form from it', async () => {
      stub()
      renderPopup()

      expect(await screen.findByText('fre 4. des.')).toBeInTheDocument()
      expect(screen.getByText('søn 6. des.')).toBeInTheDocument()
      expect(screen.getByText('Rediger reservasjon')).toBeInTheDocument()
      expect(screen.getByLabelText('Ankomst kl.')).toHaveValue('16:00')
      expect(screen.getByLabelText('Avreise kl.')).toHaveValue('13:00')
      expect(screen.getByText('Gjester (2)')).toBeInTheDocument()
      // Sorted by first name, as in a new reservation.
      const names = screen.getAllByText(/ Test$/).map((node) => node.textContent)
      expect(names).toEqual(['Kari Test', 'Ola Test'])
      expect(fetchMock).toHaveBeenCalledWith('/api/reservations/_r1', expect.anything())
    })

    it('has no quick picks and shows who created it', async () => {
      stub()
      renderPopup()
      await loaded()

      expect(screen.queryByText('Hurtigvalg')).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Kommende helg' })).not.toBeInTheDocument()
      expect(screen.getByText('Opprettet av Kari Test man 1. juni kl. 11:15')).toBeInTheDocument()
    })

    it('shows who changed it last, below the delete button', async () => {
      stub({
        reservation: () =>
          Promise.resolve(
            Response.json(stored({ updatedTime: '2026-06-02T06:00:00Z', updatedBy: 'system' })),
          ),
      })
      renderPopup()
      await loaded()

      const changed = screen.getByText('Endret av system tir 2. juni kl. 08:00')
      const remove = screen.getByRole('link', { name: 'Slett reservasjon' })
      expect(
        remove.compareDocumentPosition(changed) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('shows the raw creator when it is not a guest', async () => {
      stub({ reservation: () => Promise.resolve(Response.json(stored({ createdBy: 'system' }))) })
      renderPopup()
      await loaded()

      expect(screen.getByText('Opprettet av system man 1. juni kl. 11:15')).toBeInTheDocument()
    })

    it('shows an error with a retry when the reservation cannot be loaded', async () => {
      stub({ reservation: () => apiError(500) })
      renderPopup()
      expect(await screen.findByText('Kunne ikke hente reservasjonen.')).toBeInTheDocument()

      stub()
      await userEvent.setup().click(screen.getByRole('link', { name: 'Prøv igjen' }))

      await loaded()
    })

    it('says so, tells the caller and closes when the reservation is gone', async () => {
      stub({ reservation: () => apiError(404, 'NOT_FOUND') })
      const user = userEvent.setup()
      const { onChanged, onClose, notified } = renderPopup()

      expect(await screen.findByText('Reservasjonen finnes ikke lenger.')).toBeInTheDocument()
      await user.click(screen.getByText('OK'))

      expect(onChanged).toHaveBeenCalledExactlyOnceWith('gone')
      expect(onClose).toHaveBeenCalledOnce()
      expect(notified).toHaveBeenCalledTimes(1)
    })
  })

  describe('saving', () => {
    it('keeps "Lagre" off until something changed', async () => {
      stub()
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      expect(save()).toHaveClass('disabled')

      await removeGuest(user, 'Ola Test')

      expect(save()).not.toHaveClass('disabled')
    })

    it('sends the loaded instants and the version for a guest-only change', async () => {
      stub()
      const user = userEvent.setup()
      const { onChanged, onClose, notified } = renderPopup()
      await loaded()

      await removeGuest(user, 'Ola Test')
      await user.click(save())

      await waitFor(() => {
        expect(onChanged).toHaveBeenCalledExactlyOnceWith('saved')
      })
      expect(onClose).toHaveBeenCalledOnce()
      expect(putBodies()).toEqual([
        {
          version: 3,
          startTime: '2026-12-04T15:00:30Z',
          endTime: '2026-12-06T12:00:00Z',
          guests: [{ guestId: 'kari', fromDate: null, toDate: null }],
        },
      ])
      expect(notified).toHaveBeenCalledTimes(1)
    })

    it('rebuilds the instants when a time changed', async () => {
      stub()
      const user = userEvent.setup()
      renderPopup()
      await loaded()

      await changeArrival(user, '17:00')
      await user.click(save())

      await waitFor(() => {
        expect(putBodies()).toHaveLength(1)
      })
      expect(putBodies()[0]).toMatchObject({
        version: 3,
        startTime: '2026-12-04T16:00:00Z',
        endTime: '2026-12-06T12:00:00Z',
      })
    })

    it('saves a legacy reservation that breaks the rules for a change, while the period is unchanged', async () => {
      // 70 nights and an arrival before 02:00 (Oslo): not allowed for a new period.
      stub({
        reservation: () =>
          Promise.resolve(
            Response.json(
              stored({
                startTime: '2026-10-01T23:30:00Z',
                startDate: '2026-10-01',
                endTime: '2026-12-10T12:00:00Z',
                endDate: '2026-12-10',
              }),
            ),
          ),
      })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      expect(screen.getByLabelText('Ankomst kl.')).toHaveValue('01:30')

      await removeGuest(user, 'Ola Test')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      await user.click(save())

      await waitFor(() => {
        expect(putBodies()).toHaveLength(1)
      })
      expect(putBodies()[0]).toMatchObject({
        startTime: '2026-10-01T23:30:00Z',
        endTime: '2026-12-10T12:00:00Z',
      })
    })

    it('applies the rules once the legacy period is changed', async () => {
      stub({
        reservation: () =>
          Promise.resolve(
            Response.json(stored({ startTime: '2026-12-03T23:30:00Z', startDate: '2026-12-03' })),
          ),
      })
      const user = userEvent.setup()
      renderPopup()
      await loaded()

      await changeArrival(user, '01:15')

      expect(screen.getByText('Velg et tidspunkt mellom 02:00 og 23:59.')).toBeInTheDocument()
      expect(save()).toHaveClass('disabled')
    })

    it('leaves the edited reservation out of the booked days', async () => {
      stub({ others: [stored()] })
      const user = userEvent.setup()
      renderPopup()
      await loaded()

      // Left in, the period would overlap itself.
      await changeArrival(user, '17:00')

      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('reports an overlap that the server finds under the period', async () => {
      stub({ put: () => apiError(409, 'OVERLAP') })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await changeArrival(user, '17:00')

      await user.click(save())

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Perioden overlapper en annen reservasjon. Velg andre datoer.',
      )
    })

    it.each([
      ['INVALID_STAY', 400, 'Datoene til en av gjestene passer ikke med perioden.'],
      ['NO_GUESTS', 400, 'Kunne ikke lagre endringene. Prøv igjen.'],
      ['X', 500, 'Kunne ikke lagre endringene. Prøv igjen.'],
    ])('shows %s inline', async (code, status, text) => {
      stub({ put: () => apiError(status, code) })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await user.click(save())

      expect(await screen.findByRole('alert')).toHaveTextContent(text)
    })

    it('says so on a network failure and unlocks', async () => {
      stub({ put: () => Promise.reject(new TypeError('offline')) })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await user.click(save())

      expect(await screen.findByText(NETWORK_TEXT)).toBeInTheDocument()
      await waitFor(() => {
        expect(save()).not.toHaveClass('disabled')
      })
    })
  })

  describe('the check-in and check-out card', () => {
    it('shows the registered check-in and check-out', async () => {
      stub({
        reservation: () =>
          Promise.resolve(
            Response.json(
              stored({
                checkIn: { time: '2026-12-04T16:00:00Z', sourceName: 'CHECK_IN_SENSOR' },
                checkOut: { time: '2026-12-06T11:30:00Z', sourceName: 'VEHICLE_TRIP' },
              }),
            ),
          ),
      })
      renderPopup()
      await loaded()

      expect(screen.getByText('Innsjekk og utsjekk')).toBeInTheDocument()
      expect(screen.getByText('Via sensor')).toBeInTheDocument()
      expect(screen.getByText('Via bilturer')).toBeInTheDocument()
    })

    it('is left out when there is neither', async () => {
      stub({})
      renderPopup()
      await loaded()

      expect(screen.queryByText('Innsjekk og utsjekk')).not.toBeInTheDocument()
    })
  })

  describe('the note about check-in and check-out', () => {
    const withCheckIn = () =>
      Promise.resolve(
        Response.json(stored({ checkIn: { time: '2026-12-04T16:00:00Z', sourceName: 'X' } })),
      )

    it('shows only when the times change and there is a check-in', async () => {
      stub({ reservation: withCheckIn })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      expect(screen.queryByText('Innsjekk og utsjekk beregnes på nytt')).not.toBeInTheDocument()

      await changeArrival(user, '17:00')

      expect(screen.getByText('Innsjekk og utsjekk beregnes på nytt')).toBeInTheDocument()
    })

    it('does not show without a check-in or check-out', async () => {
      stub()
      const user = userEvent.setup()
      renderPopup()
      await loaded()

      await changeArrival(user, '17:00')

      expect(screen.queryByText('Innsjekk og utsjekk beregnes på nytt')).not.toBeInTheDocument()
    })
  })

  describe('a change by someone else, or a reservation that is gone', () => {
    it('offers to load again after a version conflict, with fresh data and no old edits', async () => {
      let version = 3
      stub({
        reservation: () => Promise.resolve(Response.json(stored({ version }))),
        put: () => {
          version = 4
          return apiError(412, 'VERSION_MISMATCH')
        },
      })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')
      await user.click(save())

      expect(await screen.findByText('Reservasjonen er endret av noen andre.')).toBeInTheDocument()
      await user.click(screen.getByText('Last inn på nytt'))

      // The edit is gone: both guests are back, and the new version is used.
      expect(await screen.findByText('Gjester (2)')).toBeInTheDocument()
      expect(save()).toHaveClass('disabled')
      await removeGuest(user, 'Kari Test')
      await user.click(save())
      await waitFor(() => {
        expect(putBodies()).toHaveLength(2)
      })
      expect(putBodies()[1]).toMatchObject({ version: 4 })
    })

    it('does not tell the app about a version conflict, nothing changed', async () => {
      stub({ put: () => apiError(412, 'VERSION_MISMATCH') })
      const user = userEvent.setup()
      const { notified } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')
      await user.click(save())

      expect(await screen.findByText('Reservasjonen er endret av noen andre.')).toBeInTheDocument()

      expect(notified).not.toHaveBeenCalled()
    })

    it('says so and closes when the reservation was deleted by someone else while saving', async () => {
      stub({ put: () => apiError(404, 'NOT_FOUND') })
      const user = userEvent.setup()
      const { onChanged, onClose, notified } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')
      await user.click(save())

      expect(await screen.findByText('Reservasjonen finnes ikke lenger.')).toBeInTheDocument()
      expect(onChanged).not.toHaveBeenCalled()
      await user.click(screen.getByText('OK'))

      expect(onChanged).toHaveBeenCalledExactlyOnceWith('gone')
      expect(onClose).toHaveBeenCalledOnce()
      expect(notified).toHaveBeenCalledTimes(1)
    })
  })

  describe('when the popup is gone before the answer comes', () => {
    it('still tells the caller about a save, but does not close', async () => {
      let finish: (response: Response) => void = () => undefined
      stub({
        put: () =>
          new Promise<Response>((resolve) => {
            finish = resolve
          }),
      })
      const user = userEvent.setup()
      const { onChanged, onClose, unmount } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')
      await user.click(save())
      await waitFor(() => {
        expect(putBodies()).toHaveLength(1)
      })

      unmount()
      await act(async () => {
        finish(Response.json(stored()))
        await Promise.resolve()
      })

      await waitFor(() => {
        expect(onChanged).toHaveBeenCalledExactlyOnceWith('saved')
      })
      expect(onClose).not.toHaveBeenCalled()
    })

    it('shows no alert for a failure that comes after the popup was closed', async () => {
      let finish: (response: Response) => void = () => undefined
      stub({
        put: () =>
          new Promise<Response>((resolve) => {
            finish = resolve
          }),
      })
      const user = userEvent.setup()
      const { onChanged, onClose, unmount } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')
      await user.click(save())
      await waitFor(() => {
        expect(putBodies()).toHaveLength(1)
      })

      unmount()
      // A 403 would open the no-access alert (and close the popup after it) for a form that is there.
      await act(async () => {
        finish(Response.json({ code: 'FORBIDDEN' }, { status: 403 }))
        await Promise.resolve()
      })

      expect(screen.queryByText(NO_ACCESS_TEXT)).not.toBeInTheDocument()
      expect(onChanged).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
    })
  })

  describe('a reservation that is deleted before the reload', () => {
    it('says it is gone, tells the caller and closes', async () => {
      let gone = false
      stub({
        reservation: () =>
          gone ? apiError(404, 'NOT_FOUND') : Promise.resolve(Response.json(stored())),
        put: () => {
          gone = true
          return apiError(412, 'VERSION_MISMATCH')
        },
      })
      const user = userEvent.setup()
      const { onChanged, onClose, notified } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')
      await user.click(save())
      await user.click(await screen.findByText('Last inn på nytt'))

      expect(await screen.findByText('Reservasjonen finnes ikke lenger.')).toBeInTheDocument()
      await user.click(screen.getByText('OK'))

      expect(onChanged).toHaveBeenCalledExactlyOnceWith('gone')
      expect(onClose).toHaveBeenCalledOnce()
      expect(notified).toHaveBeenCalledTimes(1)
    })
  })

  describe('deleting', () => {
    const deleteButton = () => screen.getByRole('link', { name: 'Slett reservasjon' })

    it('asks first, then deletes with the version, tells the caller and closes', async () => {
      stub()
      const user = userEvent.setup()
      const { onChanged, onClose, notified } = renderPopup()
      await loaded()

      await user.click(deleteButton())
      expect(await screen.findByText('Slette reservasjonen?')).toBeInTheDocument()
      expect(screen.queryByText(/Statistikken endres/)).not.toBeInTheDocument()
      expect(fetchMock).not.toHaveBeenCalledWith(
        expect.stringContaining('?version='),
        expect.anything(),
      )
      await user.click(screen.getByText('Slett'))

      await waitFor(() => {
        expect(onChanged).toHaveBeenCalledExactlyOnceWith('deleted')
      })
      expect(onClose).toHaveBeenCalledOnce()
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/reservations/_r1?version=3',
        expect.objectContaining({ method: 'DELETE' }),
      )
      expect(notified).toHaveBeenCalledTimes(1)
    })

    it('asks only about the delete, not about unsaved edits', async () => {
      stub()
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await user.click(deleteButton())

      expect(await screen.findByText('Slette reservasjonen?')).toBeInTheDocument()
      // Only the delete sheet is open (the cancel sheet is in the page, closed).
      expect(document.querySelectorAll('.actions-modal.modal-in')).toHaveLength(1)
    })

    it.each([
      ['is over', { status: 'COMPLETED' }],
      ['has a check-in', { checkIn: { time: '2026-12-04T16:00:00Z', sourceName: 'X' } }],
    ])('adds a line about statistics when the reservation %s', async (_name, overrides) => {
      stub({ reservation: () => Promise.resolve(Response.json(stored(overrides))) })
      const user = userEvent.setup()
      renderPopup()
      await loaded()

      await user.click(deleteButton())

      expect(
        await screen.findByText('Statistikken endres, og det kan ikke angres.'),
      ).toBeInTheDocument()
    })

    it('counts a missing reservation as deleted', async () => {
      stub({ del: () => apiError(404, 'NOT_FOUND') })
      const user = userEvent.setup()
      const { onChanged, onClose, notified } = renderPopup()
      await loaded()

      await user.click(deleteButton())
      await user.click(await screen.findByText('Slett'))

      await waitFor(() => {
        expect(onChanged).toHaveBeenCalledExactlyOnceWith('deleted')
      })
      expect(onClose).toHaveBeenCalledOnce()
      expect(screen.queryByText('Reservasjonen finnes ikke lenger.')).not.toBeInTheDocument()
      expect(notified).toHaveBeenCalledTimes(1)
    })

    it('offers to load again after a version conflict', async () => {
      stub({ del: () => apiError(412, 'VERSION_MISMATCH') })
      const user = userEvent.setup()
      const { onChanged } = renderPopup()
      await loaded()

      await user.click(deleteButton())
      await user.click(await screen.findByText('Slett'))

      expect(await screen.findByText('Reservasjonen er endret av noen andre.')).toBeInTheDocument()
      expect(onChanged).not.toHaveBeenCalled()
    })

    it.each([
      [503, 'Tjenesten er opptatt. Prøv igjen om litt.'],
      [500, 'Kunne ikke slette reservasjonen. Prøv igjen.'],
    ])('shows a %i inline and keeps the editor open', async (status, text) => {
      stub({ del: () => apiError(status) })
      const user = userEvent.setup()
      const { onClose } = renderPopup()
      await loaded()

      await user.click(deleteButton())
      await user.click(await screen.findByText('Slett'))

      expect(await screen.findByRole('alert')).toHaveTextContent(text)
      expect(onClose).not.toHaveBeenCalled()
    })

    it('locks Lagre and Slett while a delete is sent', async () => {
      let finish: (response: Response) => void = () => undefined
      stub({
        del: () =>
          new Promise<Response>((resolve) => {
            finish = resolve
          }),
      })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await user.click(deleteButton())
      await user.click(await screen.findByText('Slett'))

      await waitFor(() => {
        expect(save()).toHaveClass('disabled')
      })
      // As in the guest popup, a list button is disabled through its row.
      expect(deleteButton().closest('li')).toHaveClass('disabled')
      await act(async () => {
        finish(new Response(null, { status: 204 }))
        await Promise.resolve()
      })
    })
  })

  describe('a delete that fails for the whole app', () => {
    const tapDelete = async (user: User) => {
      await user.click(screen.getByRole('link', { name: 'Slett reservasjon' }))
      await user.click(await screen.findByText('Slett'))
    }

    it('says so and closes when the user has no access', async () => {
      stub({ del: () => apiError(403, 'FORBIDDEN') })
      const user = userEvent.setup()
      const { onClose, onChanged } = renderPopup()
      await loaded()

      await tapDelete(user)
      expect(await screen.findByText(NO_ACCESS_TEXT)).toBeInTheDocument()
      await user.click(screen.getByText('OK'))

      expect(onClose).toHaveBeenCalledOnce()
      expect(onChanged).not.toHaveBeenCalled()
    })

    it('says so on a network failure and unlocks', async () => {
      stub({ del: () => Promise.reject(new TypeError('offline')) })
      const user = userEvent.setup()
      const { onChanged } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await tapDelete(user)

      expect(await screen.findByText(NETWORK_TEXT)).toBeInTheDocument()
      await waitFor(() => {
        expect(save()).not.toHaveClass('disabled')
      })
      expect(onChanged).not.toHaveBeenCalled()
    })

    it('scrolls the text into view, as the button is below it', async () => {
      const scrollIntoView = vi.fn()
      // jsdom has no `scrollIntoView`.
      Element.prototype.scrollIntoView = scrollIntoView
      stub({ del: () => apiError(500) })
      const user = userEvent.setup()
      renderPopup()
      await loaded()

      await tapDelete(user)

      await vi.waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalled()
      })
    })
  })

  it('opens the delete sheet on a tap on Slett reservasjon when nothing is sent', async () => {
    // The control for the next test: it shows that the selector sees an open sheet.
    stub()
    const user = userEvent.setup()
    renderPopup()
    await loaded()

    await user.click(screen.getByRole('link', { name: 'Slett reservasjon' }))

    await waitFor(() => {
      expect(document.querySelector('.actions-modal.modal-in')).not.toBeNull()
    })
  })

  it('ignores a tap on Slett reservasjon while a save is sent', async () => {
    stub({ put: () => new Promise<Response>(() => undefined) })
    const user = userEvent.setup()
    renderPopup()
    await loaded()
    await removeGuest(user, 'Ola Test')
    await user.click(save())
    await waitFor(() => {
      expect(save()).toHaveClass('disabled')
    })

    // jsdom ignores the pointer-events rule of the disabled row, so the click arrives.
    await user.click(screen.getByRole('link', { name: 'Slett reservasjon' }))

    // Framework7 keeps the sheet in the page; it is open only with the `modal-in` class.
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(document.querySelector('.actions-modal.modal-in')).toBeNull()
  })

  describe('the busy check', () => {
    it('shows the preloader on Lagre for a save, but not for a delete', async () => {
      let finish: (response: Response) => void = () => undefined
      const pending = () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        })
      stub({ put: pending, del: pending })
      const user = userEvent.setup()
      renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await user.click(screen.getByRole('link', { name: 'Slett reservasjon' }))
      await user.click(await screen.findByText('Slett'))
      await waitFor(() => {
        expect(save()).toHaveClass('disabled')
      })
      expect(save()).not.toHaveAttribute('aria-busy', 'true')
      await act(async () => {
        finish(Response.json({ code: 'X' }, { status: 500 }))
        await Promise.resolve()
      })
      await waitFor(() => {
        expect(save()).not.toHaveClass('disabled')
      })

      await user.click(save())
      await waitFor(() => {
        expect(save()).toHaveAttribute('aria-busy', 'true')
      })
      await act(async () => {
        finish(Response.json({ code: 'X' }, { status: 500 }))
        await Promise.resolve()
      })
    })
  })

  describe('leaving', () => {
    it('closes at once on "Avbryt" when nothing was changed', async () => {
      stub()
      const user = userEvent.setup()
      const { onClose } = renderPopup()
      await loaded()

      await user.click(screen.getByRole('link', { name: 'Avbryt' }))

      expect(onClose).toHaveBeenCalledOnce()
    })

    it('asks before throwing changes away', async () => {
      stub()
      const user = userEvent.setup()
      const { onClose } = renderPopup()
      await loaded()
      await removeGuest(user, 'Ola Test')

      await user.click(screen.getByRole('link', { name: 'Avbryt' }))

      expect(await screen.findByText('Forkast endringene?')).toBeInTheDocument()
      expect(screen.getByText('Det du har endret blir ikke lagret.')).toBeInTheDocument()
      await user.click(screen.getByText('Forkast'))
      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})
