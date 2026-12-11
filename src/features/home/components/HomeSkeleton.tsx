import { Block, BlockTitle, Card } from 'framework7-react'
import { ReservationCardSkeleton } from '@/features/reservations/index.ts'
import '@/features/home/components/ReserveButton.css'
import '@/shared/ui/StatGrid.css'
import './HomeSkeleton.css'

const wave = 'skeleton-text skeleton-effect-wave'

// Repeats the markup of `StatGrid` (shared/ui) with skeleton text: change both together.
function StatSkeleton({ width }: { width: number }) {
  return (
    <Card className="stat-card">
      <span className="skeleton-block skeleton-effect-wave home-skeleton-icon" />
      <strong className={`stat-card-value ${wave}`}>00</strong>
      <span className={`stat-card-label ${wave}`}>{'X'.repeat(width)}</span>
    </Card>
  )
}

// Placeholder for the Home content while the API answers: the same structure as the loaded page.
export default function HomeSkeleton() {
  return (
    <>
      <div role="status" className="home-skeleton-status">
        Laster …
      </div>
      <ReservationCardSkeleton title="Gjeldende besøk" kind="current" />
      <ReservationCardSkeleton title="Neste besøk" kind="next" />
      <Block inset className="home-reserve" aria-hidden="true">
        <div className="skeleton-block skeleton-effect-wave home-skeleton-button" />
      </Block>
      <div className="home-year" aria-hidden="true">
        <BlockTitle>Dette året</BlockTitle>
        <Block inset className="stat-grid">
          <div className="grid grid-cols-3 grid-gap">
            <StatSkeleton width={5} />
            <StatSkeleton width={6} />
            <StatSkeleton width={9} />
          </div>
        </Block>
      </div>
    </>
  )
}
