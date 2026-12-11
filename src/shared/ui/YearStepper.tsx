import { Block, Link } from 'framework7-react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import './YearStepper.css'

interface YearStepperProps {
  year: number
  /** The latest year that can be shown: the forward arrow is disabled there. */
  maxYear: number
  onChange: (year: number) => void
}

// Steps through the years: back without limit, forward up to `maxYear`.
export default function YearStepper({ year, maxYear, onChange }: YearStepperProps) {
  const atMax = year >= maxYear
  return (
    <Block className="year-stepper">
      <Link
        iconOnly
        aria-label="Forrige år"
        onClick={() => {
          onChange(year - 1)
        }}
      >
        <ChevronLeft size={24} aria-hidden="true" />
      </Link>
      <strong className="year-stepper-year">{year}</strong>
      <Link
        iconOnly
        aria-label="Neste år"
        aria-disabled={atMax}
        className={atMax ? 'disabled' : undefined}
        onClick={
          atMax
            ? undefined
            : () => {
                onChange(year + 1)
              }
        }
      >
        <ChevronRight size={24} aria-hidden="true" />
      </Link>
    </Block>
  )
}
