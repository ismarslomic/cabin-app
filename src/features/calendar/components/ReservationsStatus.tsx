import type { MonthCard } from '@/features/calendar/lib/month-model.ts'
import { ReservationCardSkeleton } from '@/features/reservations/index.ts'
import ErrorState from '@/shared/ui/ErrorState.tsx'

/** What a view of reservation cards has: loading, failed, or the cards it may draw. */
export type CardsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; cards: MonthCard[] }

interface ReservationsStatusProps {
  /** Any view state: only `status` is read, the view draws its own ready content. */
  state: Pick<CardsState, 'status'>
  onRetry: () => void
}

// What the calendar views show instead of cards: skeleton cards while loading, the error with a
// retry on failure, nothing when ready. Each view draws its own text for "no reservations".
export default function ReservationsStatus({ state, onRetry }: ReservationsStatusProps) {
  if (state.status === 'loading') {
    return (
      <>
        <ReservationCardSkeleton />
        <ReservationCardSkeleton />
      </>
    )
  }
  if (state.status === 'error') {
    return <ErrorState message="Kunne ikke hente besøkene." onRetry={onRetry} />
  }
  return null
}
