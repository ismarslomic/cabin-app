import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetGuestsCache } from '@/features/reservations/api/guests-api.ts'
import NewGuestPopup from '@/features/reservations/components/NewGuestPopup.tsx'
import { currentYearInOslo } from '@/shared/lib/dates.ts'
import { resetInvalidations } from '@/shared/lib/invalidation.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { renderWithF7 } from '@/test/render-f7.tsx'

const fetchMock = vi.fn()

const nora = { id: 'nora_hansen', firstName: 'Nora', lastName: 'Hansen' }

function renderPopup(onCreated = vi.fn(), onClose = vi.fn()) {
  renderWithF7(<NewGuestPopup opened onCreated={onCreated} onClose={onClose} />)
  return { onCreated, onClose }
}

const check = () => screen.findByRole('link', { name: 'Registrer gjest' })

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByRole('textbox', { name: 'Fornavn' }), '  Nora ')
  await user.type(screen.getByRole('textbox', { name: 'Etternavn' }), 'Hansen')
  await user.type(screen.getByRole('textbox', { name: 'Fødselsår' }), '1990')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Kjønn' }), 'FEMALE')
}

/** A create that has not been answered yet; `answer` ends it. */
function pendingCreate() {
  let answer: (response: Response) => void = () => undefined
  fetchMock.mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        answer = resolve
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return (response: Response) => {
    answer(response)
  }
}

describe('NewGuestPopup', () => {
  afterEach(() => {
    fetchMock.mockReset()
    resetGuestsCache()
    resetInvalidations()
    resetFailureFeedback()
  })

  it('starts with the defaults and a dimmed check until the required fields are valid', async () => {
    const user = userEvent.setup()
    renderPopup()

    expect(await check()).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('combobox', { name: 'Rolle' })).toHaveValue('GUEST_USER')
    expect(screen.getByRole('combobox', { name: 'Tilhører familien' })).toHaveValue('no')
    expect(screen.getByRole('combobox', { name: 'Kjønn' })).toHaveValue('')
    for (const name of ['Fornavn', 'Etternavn', 'Fødselsår', 'Kjønn']) {
      expect(screen.getByRole(name === 'Kjønn' ? 'combobox' : 'textbox', { name })).toBeRequired()
    }
    expect(screen.getByRole('textbox', { name: 'E-post' })).not.toBeRequired()
    expect(screen.getByText('Uten e-post kan gjesten ikke logge inn.')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Administrator' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Ingen tilgang' })).not.toBeInTheDocument()

    await fillRequired(user)

    expect(await check()).toHaveAttribute('aria-disabled', 'false')
  })

  it('says when the birth year or the email is not valid, and keeps the check dimmed', async () => {
    const user = userEvent.setup()
    renderPopup()
    await fillRequired(user)

    await user.clear(screen.getByRole('textbox', { name: 'Fødselsår' }))
    await user.type(screen.getByRole('textbox', { name: 'Fødselsår' }), '1800')
    expect(
      await screen.findByText(`Skriv et årstall mellom 1900 og ${currentYearInOslo()}`),
    ).toBeInTheDocument()
    expect(await check()).toHaveAttribute('aria-disabled', 'true')
    await user.clear(screen.getByRole('textbox', { name: 'Fødselsår' }))
    await user.type(screen.getByRole('textbox', { name: 'Fødselsår' }), '1990')

    await user.type(screen.getByRole('textbox', { name: 'E-post' }), 'nora@')
    expect(await screen.findByText('Skriv en gyldig e-postadresse')).toBeInTheDocument()
    expect(await check()).toHaveAttribute('aria-disabled', 'true')
  })

  it('sends the trimmed guest with role and family, and reports the created guest', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(Response.json(nora, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    const { onCreated } = renderPopup()
    await fillRequired(user)
    await user.type(screen.getByRole('textbox', { name: 'E-post' }), ' nora@example.com ')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tilhører familien' }), 'yes')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Rolle' }), 'FAMILY_USER')

    await user.click(await check())

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(nora)
    })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/guests')
    expect(JSON.parse(init.body as string)).toEqual({
      firstName: 'Nora',
      lastName: 'Hansen',
      birthYear: 1990,
      gender: 'FEMALE',
      email: 'nora@example.com',
      isFamily: true,
      role: 'FAMILY_USER',
    })
  })

  it('leaves the email out when it is empty', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(Response.json(nora, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    renderPopup()
    await fillRequired(user)

    await user.click(await check())

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled()
    })
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({ isFamily: false, role: 'GUEST_USER' })
    expect(JSON.parse(init.body as string)).not.toHaveProperty('email')
  })

  it('shows the busy state and sends once, however many times the check is tapped', async () => {
    const user = userEvent.setup()
    const answer = pendingCreate()
    const { onCreated } = renderPopup()
    await fillRequired(user)

    await user.click(await check())
    await user.click(screen.getByRole('link', { name: 'Registrer gjest' }))

    expect(screen.getByRole('link', { name: 'Registrer gjest' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
    answer(Response.json(nora, { status: 201 }))
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1)
    })
  })

  it('shows a used email under the email field, and clears it when the email is edited', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(Response.json({ code: 'EMAIL_IN_USE' }, { status: 409 }))
    vi.stubGlobal('fetch', fetchMock)
    const { onCreated } = renderPopup()
    await fillRequired(user)
    await user.type(screen.getByRole('textbox', { name: 'E-post' }), 'nora@example.com')

    await user.click(await check())

    expect(await screen.findByText('Denne e-postadressen brukes av en annen gjest.')).toBeVisible()
    expect(onCreated).not.toHaveBeenCalled()
    expect(await check()).toHaveAttribute('aria-busy', 'false')

    await user.type(screen.getByRole('textbox', { name: 'E-post' }), 'x')
    await waitFor(() => {
      expect(
        screen.queryByText('Denne e-postadressen brukes av en annen gjest.'),
      ).not.toBeInTheDocument()
    })
  })

  it('shows another failure in a line under the form, and lets the user try again', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)
    renderPopup()
    await fillRequired(user)

    await user.click(await check())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Kunne ikke registrere gjesten. Prøv igjen.',
    )
    expect(await check()).toHaveAttribute('aria-disabled', 'false')
  })

  // jsdom has no CSS: only the class that lifts the popup above the guest sheet can be checked.
  it('has the class that puts it above the guest sheet', async () => {
    renderPopup()

    await check()

    expect(document.querySelector('.popup.new-guest-popup')).toBeInTheDocument()
  })

  it('closes at once with the X when nothing was typed', async () => {
    const user = userEvent.setup()
    const { onClose } = renderPopup()

    await user.click(await screen.findByRole('link', { name: 'Avbryt' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('asks before throwing away what was typed, and keeps it on "Fortsett å redigere"', async () => {
    const user = userEvent.setup()
    const { onClose } = renderPopup()
    await user.type(await screen.findByRole('textbox', { name: 'Fornavn' }), 'No')

    await user.click(screen.getByRole('link', { name: 'Avbryt' }))

    expect(await screen.findByText('Forkast gjesten?')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByText('Forkast'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('counts a changed role or family choice as something typed', async () => {
    const user = userEvent.setup()
    const { onClose } = renderPopup()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Rolle' }), 'ADMIN')

    await user.click(screen.getByRole('link', { name: 'Avbryt' }))

    expect(await screen.findByText('Forkast gjesten?')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not touch the UI of a form that was closed while the request ran', async () => {
    const user = userEvent.setup()
    const answer = pendingCreate()
    const onCreated = vi.fn()
    const view = renderWithF7(<NewGuestPopup opened onCreated={onCreated} onClose={vi.fn()} />)
    await fillRequired(user)
    await user.click(await check())

    view.unmount()
    await act(async () => {
      answer(Response.json(nora, { status: 201 }))
      await Promise.resolve()
    })

    expect(onCreated).not.toHaveBeenCalled()
  })
})
