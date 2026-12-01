import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Page } from 'framework7-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ReservationCard from '@/features/home/components/ReservationCard.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

function renderCard(onEdit?: (reservationId: string) => void) {
  renderWithF7(
    <Page>
      <ReservationCard
        reservationId="_r1"
        title="Neste besøk"
        kind="next"
        startDate="2026-11-10"
        endDate="2026-11-12"
        guests={[]}
        statusText="Om 8 dager"
        order={8}
        onEdit={onEdit}
      />
    </Page>,
  )
}

describe('ReservationCard', () => {
  beforeEach(() => {
    // The year is written only when it is not the current one: pin the clock.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-02T12:00:00Z') })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('is a link with the reservation as its name when it can be edited', async () => {
    renderCard(vi.fn())

    const link = await screen.findByRole('link', { name: /Neste besøk/ })
    expect(link).toHaveAccessibleName(/10\. nov\. – tor 12\. nov\./)
    expect(link).toHaveAccessibleName(/Om 8 dager/)
  })

  it('hands the reservation id to onEdit when tapped', async () => {
    const onEdit = vi.fn()
    renderCard(onEdit)

    await userEvent.click(await screen.findByRole('link', { name: /Neste besøk/ }))

    expect(onEdit).toHaveBeenCalledExactlyOnceWith('_r1')
  })

  it('is plain text, not a link, without onEdit', async () => {
    renderCard()

    expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
