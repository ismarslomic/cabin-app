import { screen, waitFor } from '@testing-library/react'
import { Page } from 'framework7-react'
import { describe, expect, it } from 'vitest'
import ReservationCardSkeleton from '@/features/reservations/components/ReservationCardSkeleton.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

describe('ReservationCardSkeleton', () => {
  it('shows the title and the state color when given', async () => {
    const { container } = renderWithF7(
      <Page>
        <ReservationCardSkeleton title="Neste besøk" kind="next" />
      </Page>,
    )

    expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
    expect(container.querySelector('.state-card-next')).not.toBeNull()
    expect(container.querySelector('.state-card-dot')).not.toBeNull()
  })

  it('has a gray bar as title and no state color without them', async () => {
    const { container } = renderWithF7(
      <Page>
        <ReservationCardSkeleton />
      </Page>,
    )

    // The skeleton is aria-hidden, so wait for it by its class.
    await waitFor(() => {
      expect(container.querySelector('.state-card-heading .skeleton-text')).not.toBeNull()
    })
    expect(container.querySelector('.state-card-dot')).toBeNull()
    expect(
      container.querySelector('.state-card-current, .state-card-next, .state-card-past'),
    ).toBeNull()
    expect(container.querySelectorAll('.reservation-skeleton-avatar')).toHaveLength(4)
  })

  it('has no state color with a title but no kind', async () => {
    const { container } = renderWithF7(
      <Page>
        <ReservationCardSkeleton title="Neste besøk" />
      </Page>,
    )

    expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
    expect(
      container.querySelector('.state-card-current, .state-card-next, .state-card-past'),
    ).toBeNull()
  })
})
