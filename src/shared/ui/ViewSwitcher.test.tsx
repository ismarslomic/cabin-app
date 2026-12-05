import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Navbar, Page } from 'framework7-react'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

// The first test goes through the app, because the Kalender tab renders ViewSwitcher at the top and
// holds its value; the second renders ViewSwitcher alone.
describe('ViewSwitcher', () => {
  it('has the first option active and switches when another is pressed', async () => {
    const user = userEvent.setup()
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    const month = await screen.findByRole('link', { name: 'Måned' })
    const list = screen.getByRole('link', { name: 'Liste' })
    // Capsule shape, like the other glass controls (iOS 26).
    expect(month.closest('.segmented')).toHaveClass('segmented-round')
    expect(month).toHaveClass('button-active')
    expect(list).not.toHaveClass('button-active')

    await user.click(list)

    expect(list).toHaveClass('button-active')
    expect(month).not.toHaveClass('button-active')
  })

  it('shows the value it is given and only reports a press, the page decides', async () => {
    const onChange = vi.fn()
    renderWithF7(
      <Page>
        <Navbar title="Test">
          <ViewSwitcher options={['A', 'B'] as const} value="B" onChange={onChange} />
        </Navbar>
      </Page>,
    )

    const a = await screen.findByRole('link', { name: 'A' })
    const b = screen.getByRole('link', { name: 'B' })
    expect(b).toHaveClass('button-active')
    expect(a).not.toHaveClass('button-active')

    await userEvent.click(a)

    expect(onChange).toHaveBeenCalledExactlyOnceWith('A')
    expect(b).toHaveClass('button-active')
    expect(a).not.toHaveClass('button-active')
  })
})
