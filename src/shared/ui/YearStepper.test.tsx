import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import YearStepper from '@/shared/ui/YearStepper.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

describe('YearStepper', () => {
  it('steps back and forward', async () => {
    const onChange = vi.fn()
    renderWithF7(<YearStepper year={2025} maxYear={2026} onChange={onChange} />)
    const user = userEvent.setup()

    expect(await screen.findByText('2025')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Forrige år' }))
    await user.click(screen.getByRole('link', { name: 'Neste år' }))

    expect(onChange).toHaveBeenNthCalledWith(1, 2024)
    expect(onChange).toHaveBeenNthCalledWith(2, 2026)
  })

  it('does not step past the latest year', async () => {
    const onChange = vi.fn()
    renderWithF7(<YearStepper year={2026} maxYear={2026} onChange={onChange} />)
    const user = userEvent.setup()

    const next = await screen.findByRole('link', { name: 'Neste år' })
    expect(next).toHaveAttribute('aria-disabled', 'true')
    await user.click(next)

    expect(onChange).not.toHaveBeenCalled()
  })
})
