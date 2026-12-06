import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ListView, { type ListState } from '@/features/calendar/components/ListView.tsx'
import type { ListSections } from '@/features/calendar/lib/list-model.ts'
import type { MonthCard } from '@/features/calendar/lib/month-model.ts'
import type { Reservation } from '@/features/reservations/index.ts'
import { renderWithF7 } from '@/test/render-f7.tsx'

const card = (id: string, kind: MonthCard['kind'], title: string): MonthCard => ({
  reservation: {
    id,
    startDate: '2026-11-02',
    endDate: '2026-11-04',
    remainingNights: 0,
    daysUntil: 0,
    reservationOrderInYear: 1,
    guests: [],
  } as unknown as Reservation,
  kind,
  title,
  statusText: '2 netter',
})

const ready = (sections: Partial<ListSections>): ListState => ({
  status: 'ready',
  sections: { current: [], next: [], months: [], ...sections },
})

const month = (iso: string, id: string) => ({
  month: iso,
  cards: [card(id, 'past', 'Tidligere besøk')],
})

describe('ListView', () => {
  it('draws the sections in order, each with its count, the months by name and year', async () => {
    renderWithF7(
      <ListView
        onRetry={vi.fn()}
        state={ready({
          current: [card('c', 'current', 'Gjeldende besøk')],
          next: [card('n1', 'next', 'Neste besøk'), card('n2', 'next', 'Neste besøk')],
          months: [month('2026-11-01', 'p'), month('2025-12-01', 'q')],
        })}
      />,
    )

    await screen.findByText('Pågår nå (1)')
    const headers = screen.getAllByText(/\(\d+\)$/).map((header) => header.textContent)
    expect(headers).toEqual([
      'Pågår nå (1)',
      'Neste (2)',
      'Besøk i november 2026 (1)',
      'Besøk i desember 2025 (1)',
    ])
    expect(screen.getAllByText('Neste besøk')).toHaveLength(2)
  })

  it('puts each card under its own header', async () => {
    renderWithF7(
      <ListView
        onRetry={vi.fn()}
        state={ready({
          current: [card('c', 'current', 'Gjeldende besøk')],
          next: [card('n1', 'next', 'Neste besøk'), card('n2', 'next', 'Neste besøk')],
          months: [month('2026-11-01', 'p'), month('2025-12-01', 'q')],
        })}
      />,
    )

    await screen.findByText('Pågår nå (1)')
    // A section has no role or name to query by, so its class is the handle.
    const idsUnder = (header: string) =>
      Array.from(
        (
          screen.getByText(header).closest('.list-section') as HTMLElement
        ).querySelectorAll<HTMLElement>('.reservation-card'),
      ).map((element) => element.dataset.reservationId)
    expect(idsUnder('Pågår nå (1)')).toEqual(['c'])
    expect(idsUnder('Neste (2)')).toEqual(['n1', 'n2'])
    expect(idsUnder('Besøk i november 2026 (1)')).toEqual(['p'])
    expect(idsUnder('Besøk i desember 2025 (1)')).toEqual(['q'])
  })

  it('draws a section that has only the current visit', async () => {
    renderWithF7(
      <ListView
        onRetry={vi.fn()}
        state={ready({ current: [card('c', 'current', 'Gjeldende besøk')] })}
      />,
    )

    expect(await screen.findByText('Pågår nå (1)')).toBeInTheDocument()
    expect(screen.queryByText(/^Neste \(/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Besøk i /)).not.toBeInTheDocument()
  })

  it('leaves out the sections without a visit', async () => {
    renderWithF7(
      <ListView onRetry={vi.fn()} state={ready({ months: [month('2026-11-01', 'p')] })} />,
    )

    expect(await screen.findByText('Besøk i november 2026 (1)')).toBeInTheDocument()
    expect(screen.queryByText(/^Pågår nå/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Neste \(/)).not.toBeInTheDocument()
  })

  it('says so when there is no visit at all', async () => {
    renderWithF7(<ListView state={ready({})} onRetry={vi.fn()} />)

    expect(await screen.findByText('Ingen besøk')).toBeInTheDocument()
  })

  it('shows skeleton cards while loading, and no text for an empty list', async () => {
    const { container } = renderWithF7(<ListView state={{ status: 'loading' }} onRetry={vi.fn()} />)

    // The skeleton has no role or label to query by, so its class is the handle.
    await waitFor(() => {
      expect(container.querySelectorAll('.skeleton-text').length).toBeGreaterThan(0)
    })
    expect(screen.queryByText('Ingen besøk')).not.toBeInTheDocument()
    expect(screen.queryByText('Kunne ikke hente besøkene.')).not.toBeInTheDocument()
  })

  it('shows the error and retries', async () => {
    const onRetry = vi.fn()
    renderWithF7(<ListView state={{ status: 'error' }} onRetry={onRetry} />)

    expect(await screen.findByText('Kunne ikke hente besøkene.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Prøv igjen' }))

    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('makes the cards plain text without onEdit', async () => {
    renderWithF7(
      <ListView state={ready({ next: [card('n1', 'next', 'Neste besøk')] })} onRetry={vi.fn()} />,
    )

    expect(await screen.findByText('Neste besøk')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Neste besøk/ })).not.toBeInTheDocument()
  })

  it('passes the reservation id of a tapped card, in every kind of section', async () => {
    const onEdit = vi.fn()
    renderWithF7(
      <ListView
        state={ready({
          current: [card('c', 'current', 'Gjeldende besøk')],
          next: [card('n1', 'next', 'Neste besøk')],
          months: [month('2026-11-01', 'p')],
        })}
        onEdit={onEdit}
        onRetry={vi.fn()}
      />,
    )

    await userEvent.click(await screen.findByRole('link', { name: /Gjeldende besøk/ }))
    await userEvent.click(screen.getByRole('link', { name: /Neste besøk/ }))
    await userEvent.click(screen.getByRole('link', { name: /Tidligere besøk/ }))

    expect(onEdit).toHaveBeenNthCalledWith(1, 'c')
    expect(onEdit).toHaveBeenNthCalledWith(2, 'n1')
    expect(onEdit).toHaveBeenNthCalledWith(3, 'p')
  })
})
