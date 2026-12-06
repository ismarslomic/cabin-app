import { Button, Segmented, Subnavbar } from 'framework7-react'
import './ViewSwitcher.css'

interface ViewSwitcherProps<T extends string> {
  options: readonly T[]
  /** The active option; the page owns it, because the page decides what each option shows. */
  value: T
  onChange: (value: T) => void
}

// iOS segmented control for switching between views of the same page (e.g. the month and the
// list view of the calendar).
// Renders a Subnavbar, so it must be a child of <Navbar>; it stays pinned under the title (glass).
export default function ViewSwitcher<T extends string>({
  options,
  value,
  onChange,
}: ViewSwitcherProps<T>) {
  return (
    <Subnavbar>
      <Segmented strong round>
        {options.map((option) => (
          <Button
            key={option}
            active={option === value}
            onClick={() => {
              onChange(option)
            }}
          >
            {option}
          </Button>
        ))}
      </Segmented>
    </Subnavbar>
  )
}
