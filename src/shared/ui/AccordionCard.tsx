import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionToggle,
  Block,
} from 'framework7-react'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import './AccordionCard.css'

interface AccordionCardProps {
  /** The heading of the card; an icon may come before the text. */
  title: ReactNode
  /** A muted line under the title. Left out when there is none. */
  subtitle?: string
  /** The end of the header, before the chevron (a value, a count). The header is balanced without it. */
  end?: ReactNode
  /** Whether the card starts open. */
  opened?: boolean
  /** A class for the card, for the styles of the content that belong to the feature. */
  className?: string
  /** What opens: it stays in the same card, below the header, with no divider between them. */
  children: ReactNode
}

// A card whose header opens to more: title, an optional muted line, an optional value and a chevron
// that turns when it is open. It is the shape of the groups on the Kjøring visit page, so every
// expandable card looks like one family.
export default function AccordionCard({
  title,
  subtitle,
  end,
  opened,
  className,
  children,
}: AccordionCardProps) {
  return (
    <Block strong inset className={className ? `accordion-card ${className}` : 'accordion-card'}>
      <Accordion>
        <AccordionItem opened={opened}>
          <AccordionToggle>
            <div className="accordion-card-header">
              <div className="accordion-card-heading">
                <strong className="accordion-card-title">{title}</strong>
                {subtitle && <span className="accordion-card-subtitle">{subtitle}</span>}
              </div>
              {end}
              <ChevronDown size={20} className="accordion-card-chevron" aria-hidden="true" />
            </div>
          </AccordionToggle>
          <AccordionContent>{children}</AccordionContent>
        </AccordionItem>
      </Accordion>
    </Block>
  )
}
