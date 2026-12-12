import ErrorState from '@/shared/ui/ErrorState.tsx'

// The Kjøring list and a visit page fail to load in the same way: the same text and a retry.
export default function TripsError({ onRetry }: { onRetry: () => Promise<void> }) {
  return (
    <ErrorState
      message="Kunne ikke hente kjøringen."
      onRetry={() => {
        void onRetry()
      }}
    />
  )
}
