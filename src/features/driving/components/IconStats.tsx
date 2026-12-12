import type { LucideIcon } from 'lucide-react'
import './drive-tone.css'
import './IconStats.css'

export interface IconStat {
  icon: LucideIcon
  /** The accessible name of the icon, so a test (and a screen reader) can tell the figures apart. */
  label: string
  text: string
  /** Colors the figure when it is clearly better (`faster`) or worse (`slower`) than the average. */
  tone?: 'faster' | 'slower'
}

// Figures in one line, each with a small icon before it and no separator: the distance, the driving
// time and the speed of a visit or a leg. Wraps as whole figures when the line is too narrow.
export default function IconStats({ stats }: { stats: IconStat[] }) {
  return (
    <span className="icon-stats">
      {stats.map(({ icon: Icon, label, text, tone }) => (
        <span key={label} className={tone ? `icon-stat drive-${tone}` : 'icon-stat'}>
          <Icon size={14} aria-label={label} role="img" />
          {text}
        </span>
      ))}
    </span>
  )
}
