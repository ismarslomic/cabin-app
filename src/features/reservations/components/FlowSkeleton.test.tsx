import { screen } from '@testing-library/react'
import { Page } from 'framework7-react'
import { describe, expect, it } from 'vitest'
import FlowSkeleton from '@/features/reservations/components/FlowSkeleton.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

// The period card has three rows (arrival, departure, duration); the guest card ends with the add row.
function expectPeriodAndGuestRows() {
  const lists = document.querySelectorAll('ul')
  expect(lists[0]?.querySelectorAll('li')).toHaveLength(3)
  expect(lists[1]?.querySelectorAll('li')).toHaveLength(4)
  expect(document.querySelectorAll('.flow-skeleton-icon')).toHaveLength(1)
}

describe('FlowSkeleton', () => {
  it('has the quick picks and no delete button for a new reservation', async () => {
    renderWithF7(
      <Page>
        <FlowSkeleton />
      </Page>,
    )

    expect(await screen.findByRole('status')).toHaveTextContent('Laster')
    expect(document.querySelector('.flow-skeleton-segmented')).not.toBeNull()
    expectPeriodAndGuestRows()
    expect(document.querySelector('.flow-skeleton-button')).toBeNull()
  })

  it('has no quick picks but a delete button and audit lines for an edit', async () => {
    renderWithF7(
      <Page>
        <FlowSkeleton edit />
      </Page>,
    )

    expect(await screen.findByRole('status')).toHaveTextContent('Laster')
    expect(document.querySelector('.flow-skeleton-segmented')).toBeNull()
    expectPeriodAndGuestRows()
    expect(document.querySelector('.flow-skeleton-button')).not.toBeNull()
    expect(document.querySelectorAll('.block-footer .skeleton-text')).toHaveLength(2)
  })
})
