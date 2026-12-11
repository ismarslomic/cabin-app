import { Car, Moon, Users } from 'lucide-react'
import type { CurrentYearStats } from '@/features/home/api/stats-api.ts'
import { formatKm } from '@/shared/lib/distance.ts'
import StatGrid from '@/shared/ui/StatGrid.tsx'

// This year's visits, nights and driving distance.
export default function YearStats({ stats }: { stats: CurrentYearStats }) {
  return (
    <StatGrid
      columns={3}
      stats={[
        { icon: Users, value: String(stats.visits), label: 'Besøk' },
        { icon: Moon, value: String(stats.totalNights), label: 'Netter' },
        { icon: Car, value: formatKm(stats.totalDistanceKm), label: 'Kjørte km' },
      ]}
    />
  )
}
