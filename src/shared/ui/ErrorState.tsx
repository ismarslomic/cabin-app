import { Block, Button } from 'framework7-react'
import { TriangleAlert } from 'lucide-react'
import './ErrorState.css'

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

// A page or section that failed to load: an icon, the message and a retry, in place of the content.
// Like Apple's "unable to load" screens: neutral text (red is for destructive actions and invalid
// fields), a symbol so it reads as an error without relying on color, and one tonal button.
export default function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="error-state">
      <Block className="text-align-center">
        <TriangleAlert size={32} className="error-state-icon" aria-hidden="true" />
        <p>{message}</p>
        <Button tonal round onClick={onRetry}>
          Prøv igjen
        </Button>
      </Block>
    </div>
  )
}
