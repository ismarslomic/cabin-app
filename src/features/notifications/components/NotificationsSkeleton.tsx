import { BlockTitle, List, ListItem } from 'framework7-react'
import '@/shared/ui/state-card.css'
import './NotificationRow.css'
import './NotificationsSkeleton.css'

const wave = 'skeleton-text skeleton-effect-wave'

// Placeholder for the list while the API answers: a heading and cards of the same structure as the
// loaded list.
export default function NotificationsSkeleton() {
  return (
    <>
      <div role="status" className="notifications-skeleton-status">
        Laster …
      </div>
      <div aria-hidden="true">
        <BlockTitle>
          <span className={wave}>{'X'.repeat(14)}</span>
        </BlockTitle>
        {[0, 1, 2].map((index) => (
          <List
            key={index}
            strong
            inset
            outline={false}
            mediaList
            className="state-card notification-card"
          >
            <ListItem>
              <span slot="media" className="notification-media">
                <span className="skeleton-block skeleton-effect-wave notification-skeleton-icon" />
              </span>
              <span slot="title" className={wave}>
                {'X'.repeat(26)}
              </span>
              <span slot="footer" className={wave}>
                {'X'.repeat(18)}
              </span>
            </ListItem>
          </List>
        ))}
      </div>
    </>
  )
}
