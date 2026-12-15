import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { App as F7App } from 'framework7-react'
import { describe, expect, it, vi } from 'vitest'
import type { Guest } from '@/features/reservations/api/types.ts'
import GuestPicker from '@/features/reservations/components/GuestPicker.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

describe('GuestPicker', () => {
  // React's StrictMode mounts the sheet twice in development. With `swipeToClose`, Framework7 then
  // leaves a touch handler on a destroyed sheet, which throws on the first touch (for example in
  // the search field). The sheet is closed with the "X", not with a swipe.
  it('can be touched without errors, also when mounted twice (StrictMode)', async () => {
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => {
      errors.push(event.error)
      event.preventDefault()
    }
    window.addEventListener('error', onError)
    renderWithF7(<GuestPicker opened available={[]} room={5} onAdd={vi.fn()} onClose={vi.fn()} />)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    const sheet = document.querySelector('.sheet-modal') as HTMLElement
    for (const type of ['touchstart', 'mousedown']) {
      act(() => {
        sheet.dispatchEvent(new Event(type, { bubbles: true }))
      })
    }

    window.removeEventListener('error', onError)
    expect(errors).toEqual([])
  })

  describe('registering a new guest', () => {
    const ola = { id: 'ola', firstName: 'Ola', lastName: 'Test', isFamily: false } as Guest
    const nora = { id: 'nora', firstName: 'Nora', lastName: 'Hansen', isFamily: false } as Guest

    type Props = Parameters<typeof GuestPicker>[0]
    const ui = (props: Partial<Props>) => (
      <StrictMode>
        <F7App theme="ios">
          <GuestPicker
            opened
            available={[ola]}
            room={5}
            onAdd={vi.fn()}
            onClose={vi.fn()}
            {...props}
          />
        </F7App>
      </StrictMode>
    )

    it('has no row for registering a guest unless the parent allows it', async () => {
      renderWithF7(
        <GuestPicker opened available={[ola]} room={5} onAdd={vi.fn()} onClose={vi.fn()} />,
      )

      expect(await screen.findByText('Ola Test')).toBeInTheDocument()
      expect(screen.queryByText('Registrer ny gjest')).not.toBeInTheDocument()
    })

    it('shows the row under the search field, and opens the form from it', async () => {
      const onRegisterNew = vi.fn()
      renderWithF7(
        <GuestPicker
          opened
          available={[ola]}
          room={5}
          onAdd={vi.fn()}
          onClose={vi.fn()}
          onRegisterNew={onRegisterNew}
        />,
      )

      const row = await screen.findByText('Registrer ny gjest')
      const search = screen.getByPlaceholderText('Søk etter gjest')
      expect(search.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      await userEvent.click(row)

      expect(onRegisterNew).toHaveBeenCalledTimes(1)
    })

    it('ticks the new guest once the guest list has it, and not before', async () => {
      const onAdd = vi.fn()
      const view = renderWithF7(<></>)
      view.rerender(ui({ onAdd, newGuestId: 'nora' }))

      // The list does not have the guest yet: nothing is ticked, so no unknown id can be added.
      expect(await screen.findByText('Ingen valgt')).toBeInTheDocument()
      await userEvent.click(screen.getByText('Ola Test'))
      await userEvent.click(screen.getByRole('link', { name: 'Legg til valgte' }))
      expect(onAdd).toHaveBeenLastCalledWith(['ola'])

      view.rerender(ui({ onAdd, newGuestId: 'nora', available: [ola, nora] }))

      expect(await screen.findByText('2 valgt')).toBeInTheDocument()
      expect(screen.getByRole('checkbox', { name: 'Nora Hansen' })).toBeChecked()
    })

    it('ticks the new guest only once: it can be unticked again', async () => {
      const view = renderWithF7(<></>)
      view.rerender(ui({ newGuestId: 'nora', available: [ola, nora] }))
      expect(await screen.findByText('1 valgt')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('checkbox', { name: 'Nora Hansen' }))

      expect(await screen.findByText('Ingen valgt')).toBeInTheDocument()
    })
  })
})
