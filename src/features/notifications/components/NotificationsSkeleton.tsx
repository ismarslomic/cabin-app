import { List, ListGroup, ListItem } from 'framework7-react'
import './NotificationsSkeleton.css'

const wave = 'skeleton-text skeleton-effect-wave'

// Placeholder for the list while the API answers: rows of the same structure as the loaded list.
export default function NotificationsSkeleton() {
  return (
    <>
      <div role="status" className="notifications-skeleton-status">
        Laster …
      </div>
      <List strong inset outline={false} aria-hidden="true">
        <ListGroup>
          <ListItem groupTitle>
            <span className={wave}>{'X'.repeat(5)}</span>
          </ListItem>
          {[0, 1, 2, 3].map((index) => (
            <ListItem key={index} className="notification-row">
              <span
                slot="media"
                className="skeleton-block skeleton-effect-wave notification-skeleton-icon"
              />
              <span slot="title" className={wave}>
                {'X'.repeat(28)}
              </span>
              <span slot="after" className={wave}>
                {'X'.repeat(5)}
              </span>
              <span slot="footer" className={wave}>
                00:00
              </span>
            </ListItem>
          ))}
        </ListGroup>
      </List>
    </>
  )
}
