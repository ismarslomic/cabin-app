import { screen } from '@testing-library/react'
import { Car, Users } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import StatGrid from '@/shared/ui/StatGrid.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

const stats = [
  { icon: Users, value: '3', label: 'Besøk' },
  { icon: Car, value: '1 240', label: 'Kjørte km' },
]

describe('StatGrid', () => {
  it('shows every value with its label', async () => {
    renderWithF7(<StatGrid stats={stats} columns={2} />)

    expect(await screen.findByText('Besøk')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('Kjørte km')).toBeInTheDocument()
    expect(screen.getByText('1 240')).toBeInTheDocument()
  })

  it.each([2, 3] as const)('uses %i columns when asked to', async (columns) => {
    const { container } = renderWithF7(<StatGrid stats={stats} columns={columns} />)

    await screen.findByText('Besøk')
    // A plain div with a layout class: no role or name to query by.
    expect(container.querySelector(`.grid-cols-${columns}`)).not.toBeNull()
  })
})
