import { render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'

describe('AppPage', () => {
  it('enables pull-to-refresh on every tab page', async () => {
    // Kjøring is only there for a family user or an admin.
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        input === '/api/me'
          ? Promise.resolve(Response.json({ id: 'g1', role: 'FAMILY_USER' }))
          : Promise.reject(new TypeError('Failed to fetch')),
      ),
    )
    const { container } = render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    await screen.findByText('Slomic smarthytte')

    // Hjem, Kalender, Statistikk and Kjøring.
    await waitFor(() => {
      expect(container.querySelectorAll('.page-content.ptr-content')).toHaveLength(4)
    })
  })
})
