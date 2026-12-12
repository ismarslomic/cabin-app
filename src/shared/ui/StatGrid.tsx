import { Block, Card } from 'framework7-react'
import type { LucideIcon } from 'lucide-react'
import './StatGrid.css'

export interface StatItem {
  icon: LucideIcon
  value: string
  label: string
}

// Written out so each class name is a literal Framework7 grid class.
const COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3' } as const

function Stat({ icon: Icon, value, label }: StatItem) {
  return (
    <Card className="stat-card">
      <Icon size={22} aria-hidden="true" />
      <strong className="stat-card-value">{value}</strong>
      <span className="stat-card-label">{label}</span>
    </Card>
  )
}

/**
 * An inset grid of stat cards (icon, big value, small label), 2 or 3 columns. Labels must be
 * unique: they are the React keys. `HomeSkeleton` repeats this markup, so change both together.
 */
export default function StatGrid({
  stats,
  columns,
}: {
  stats: StatItem[]
  columns: keyof typeof COLUMNS
}) {
  return (
    <Block inset className="stat-grid">
      <div className={`grid ${COLUMNS[columns]} grid-gap`}>
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </div>
    </Block>
  )
}
