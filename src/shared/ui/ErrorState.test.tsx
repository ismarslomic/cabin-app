import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

describe('ErrorState', () => {
  it('announces the message as an alert, with a retry button', async () => {
    renderWithF7(<ErrorState message="Kunne ikke hente besøkene." onRetry={vi.fn()} />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Kunne ikke hente besøkene.')
    expect(screen.getByRole('link', { name: 'Prøv igjen' })).toBeInTheDocument()
  })

  it('calls onRetry when the button is tapped', async () => {
    const onRetry = vi.fn()
    renderWithF7(<ErrorState message="Kunne ikke hente besøkene." onRetry={onRetry} />)

    await userEvent.click(await screen.findByRole('link', { name: 'Prøv igjen' }))

    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('has a decorative icon and a tonal, round button', async () => {
    const { container } = renderWithF7(
      <ErrorState message="Kunne ikke hente besøkene." onRetry={vi.fn()} />,
    )

    await screen.findByRole('alert')
    // The symbol is for the eye only: the text already says it, so it is hidden from screen readers.
    // An svg has no role or name to query by, so its class is the handle.
    expect(container.querySelector('svg.error-state-icon')).toHaveAttribute('aria-hidden', 'true')
    const retry = screen.getByRole('link', { name: 'Prøv igjen' })
    expect(retry).toHaveClass('button-tonal')
    expect(retry).toHaveClass('button-round')
  })
})
