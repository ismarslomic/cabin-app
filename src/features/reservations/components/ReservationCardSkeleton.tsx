import { List, ListItem } from 'framework7-react'
import '@/shared/ui/state-card.css'
import './AvatarStack.css'
import './ReservationCard.css'
import './ReservationCardSkeleton.css'

const wave = 'skeleton-text skeleton-effect-wave'

// Framework7's skeleton font only has plain ASCII glyphs: other characters (æ, ø, å, –) would show
// up as real letters inside the gray bars. Keep the placeholder texts ASCII-only.
const DATES = 'Xxxxxxxxxxxxxxxxxxxxxx'
const STATUS = 'Xxxxxxxxxxxx'
const TITLE = 'Xxxxxxxxxxxx'

interface ReservationCardSkeletonProps {
  /** Heading shown while loading. Without it the heading is a gray bar. */
  title?: string
  /** State color of the card. Without it the card has no state color. */
  kind?: 'current' | 'next' | 'past'
}

// Placeholder for a ReservationCard while the API answers: the same structure as the loaded card.
export default function ReservationCardSkeleton({ title, kind }: ReservationCardSkeletonProps) {
  return (
    <List
      strong
      inset
      mediaList
      className={
        kind ? `state-card state-card-${kind} reservation-card` : 'state-card reservation-card'
      }
      aria-hidden="true"
    >
      <ListItem>
        <span slot="header" className="state-card-heading">
          {title ? (
            <>
              <span className="state-card-dot" />
              {title}
            </>
          ) : (
            <span className={wave}>{TITLE}</span>
          )}
        </span>
        <span slot="title" className={wave}>
          {DATES}
        </span>
        <span slot="footer" className={wave}>
          {STATUS}
        </span>
        <span slot="after" className="avatar-stack">
          {Array.from({ length: 4 }, (_, index) => (
            <span
              key={index}
              className="skeleton-block skeleton-effect-wave reservation-skeleton-avatar"
            />
          ))}
        </span>
      </ListItem>
    </List>
  )
}
