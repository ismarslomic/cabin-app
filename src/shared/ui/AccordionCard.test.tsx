import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Page } from 'framework7-react'
import { describe, expect, it } from 'vitest'
import AccordionCard from '@/shared/ui/AccordionCard.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

const card = () => {
  const element = document.querySelector('.accordion-card .accordion-item')
  if (!element) throw new Error('The accordion is not rendered')
  return element
}

describe('AccordionCard', () => {
  it('shows the title, the muted line and the end value, with the content inside the same card', async () => {
    renderWithF7(
      <Page>
        <AccordionCard
          title="Tekniske detaljer"
          subtitle="JlrRequestException"
          end={<span>HTTP 404</span>}
        >
          <p>Innhold</p>
        </AccordionCard>
      </Page>,
    )

    expect(await screen.findByText('Tekniske detaljer')).toBeInTheDocument()
    expect(screen.getByText('JlrRequestException')).toHaveClass('accordion-card-subtitle')
    expect(screen.getByText('HTTP 404')).toBeInTheDocument()
    expect(screen.getByText('Innhold').closest('.accordion-card')).toBe(
      screen.getByText('Tekniske detaljer').closest('.accordion-card'),
    )
  })

  it('leaves out the muted line and the end value when there are none', async () => {
    renderWithF7(
      <Page>
        <AccordionCard title="Tekniske detaljer">
          <p>Innhold</p>
        </AccordionCard>
      </Page>,
    )

    await screen.findByText('Tekniske detaljer')
    expect(document.querySelector('.accordion-card-subtitle')).toBeNull()
    expect(document.querySelectorAll('.accordion-card-header > *')).toHaveLength(2)
  })

  it('is closed unless told to start open, and opens and closes when the header is tapped', async () => {
    const user = userEvent.setup()
    renderWithF7(
      <Page>
        <AccordionCard title="Tekniske detaljer">
          <p>Innhold</p>
        </AccordionCard>
      </Page>,
    )
    await screen.findByText('Tekniske detaljer')
    expect(card()).not.toHaveClass('accordion-item-opened')

    await user.click(screen.getByText('Tekniske detaljer'))
    expect(card()).toHaveClass('accordion-item-opened')

    await user.click(screen.getByText('Tekniske detaljer'))
    expect(card()).not.toHaveClass('accordion-item-opened')
  })

  it('starts open when `opened` is set, and takes a class for the content styles of its feature', async () => {
    renderWithF7(
      <Page>
        <AccordionCard title="Til hytta" opened className="trip-group">
          <p>Innhold</p>
        </AccordionCard>
      </Page>,
    )

    await screen.findByText('Til hytta')
    expect(card()).toHaveClass('accordion-item-opened')
    expect(card().closest('.accordion-card')).toHaveClass('trip-group')
  })

  it('puts the chevron where the rule that turns it expects it, so a card inside an open one does not turn', async () => {
    renderWithF7(
      <Page>
        <AccordionCard title="Ytre" opened>
          <AccordionCard title="Indre">
            <p>Innhold</p>
          </AccordionCard>
        </AccordionCard>
      </Page>,
    )
    await screen.findByText('Indre')

    // jsdom applies no CSS, so this pins the markup `AccordionCard.css` selects with child
    // combinators: item > toggle > header > chevron.
    const chevrons = [...document.querySelectorAll('.accordion-card-chevron')]
    expect(chevrons).toHaveLength(2)
    for (const chevron of chevrons) {
      const header = chevron.parentElement
      const toggle = header?.parentElement
      expect(header).toHaveClass('accordion-card-header')
      expect(toggle).toHaveClass('accordion-item-toggle')
      expect(toggle?.parentElement).toHaveClass('accordion-item')
    }
    const [outer, inner] = [...document.querySelectorAll('.accordion-item')]
    expect(outer).toHaveClass('accordion-item-opened')
    expect(inner).not.toHaveClass('accordion-item-opened')
  })
})
