import { Block, List, ListItem } from 'framework7-react'
import './NotificationSummary.css'
import './NotificationsSkeleton.css'

const wave = 'skeleton-text skeleton-effect-wave'

// Placeholder for the detail page while the API answers: the summary card, the facts and the
// button, of the same structure as the loaded page. The text is ASCII: Framework7's skeleton font
// has no other glyphs.
export default function NotificationDetailSkeleton() {
  return (
    <>
      <div role="status" className="notifications-skeleton-status">
        Laster …
      </div>
      <div aria-hidden="true">
        <Block strong inset className="notification-summary">
          <span className="skeleton-block skeleton-effect-wave notification-skeleton-icon" />
          <div className="notification-summary-text">
            <span className={`${wave} notification-summary-title`}>{'X'.repeat(22)}</span>
            <span className={`${wave} notification-summary-subtitle`}>{'X'.repeat(14)}</span>
          </div>
        </Block>
        <List strong inset>
          {[0, 1, 2].map((index) => (
            <ListItem key={index}>
              <span slot="title" className={wave}>
                {'X'.repeat(12)}
              </span>
              <span slot="after" className={wave}>
                {'X'.repeat(10)}
              </span>
            </ListItem>
          ))}
        </List>
        <Block>
          <span className="skeleton-block notification-skeleton-button" />
        </Block>
      </div>
    </>
  )
}
