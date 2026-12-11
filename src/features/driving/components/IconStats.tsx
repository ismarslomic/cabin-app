import type { LucideIcon } from 'lucide-react'
import './IconStats.css'

export interface IconStat {
  icon: LucideIcon
  /** The accessible name of the icon, so a test (and a screen reader) can tell the figures apart. */
  label: string
  text: string
}

// Figures in one line, each with a small icon before it and no separator: the distance, the driving
// time and the speed of a visit or a leg. Wraps as whole figures when the line is too narrow.
export default function IconStats({ stats }: { stats: IconStat[] }) {
  return (
    <span className="icon-stats">
      {stats.map(({ icon: Icon, label, text }) => (
        <span key={label} className="icon-stat">
          <Icon size={14} aria-label={label} role="img" />
          {text}
        </span>
      ))}
    </span>
  )
}
