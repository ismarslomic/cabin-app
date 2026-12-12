import { Block, Card, List, ListItem } from 'framework7-react'
import '@/shared/ui/StatGrid.css'
import '@/shared/ui/state-card.css'
import './DrivingSkeleton.css'
import './visit-summary.css'

const wave = 'skeleton-text skeleton-effect-wave'

// Framework7's skeleton font only has plain ASCII glyphs: keep the placeholder texts ASCII-only.
const LABELS = ['Xxxxxx', 'Xxxxxxxx', 'Xxxxxxxxx', 'Xxxxxxxxxx', 'Xxxxxxxxxxx', 'Xxxxxxxxxxxx']

// Placeholder for the Kjøring list while the API answers: the same structure as the loaded page
// (the stat cards and the visit rows), without the year stepper, which works while loading.
export default function DrivingSkeleton() {
  return (
    <div>
      <div role="status" className="driving-skeleton-status">
        Laster …
      </div>
      <div aria-hidden="true">
        <Block inset className="stat-grid">
          <div className="grid grid-cols-3 grid-gap">
            {LABELS.map((label) => (
              <Card key={label} className="stat-card">
                <span className="skeleton-block skeleton-effect-wave driving-skeleton-icon" />
                <strong className={`stat-card-value ${wave}`}>00</strong>
                <span className={`stat-card-label ${wave}`}>{label}</span>
              </Card>
            ))}
          </div>
        </Block>
        {[0, 1, 2].map((row) => (
          <List key={row} strong inset mediaList className="state-card">
            <ListItem>
              <span slot="header" className="state-card-heading">
                <span className={wave}>Xxxxxxxxxxxx</span>
              </span>
              <span slot="title" className={wave}>
                Xxxxxxxxxxxxxxxxxx
              </span>
              <span slot="after" className="visit-summary">
                <span className={`visit-trip-count ${wave}`}>Xxxxxxx</span>
                <span className={wave}>Xxxxxxxxx</span>
              </span>
              <span slot="text" className={wave}>
                Xxxxxxxxxxxxxxx
              </span>
            </ListItem>
          </List>
        ))}
      </div>
    </div>
  )
}
