import { Block, Button, List, ListItem, Navbar, Preloader } from 'framework7-react'
import NotificationDetailSkeleton from '@/features/notifications/components/NotificationDetailSkeleton.tsx'
import LinkedText from '@/features/notifications/components/LinkedText.tsx'
import {
  LOAD_FAILED_TEXT,
  MARK_FAILED_TEXT,
  NOT_FOUND_TEXT,
} from '@/features/notifications/api/error-texts.ts'
import type { AppNotification } from '@/features/notifications/api/types.ts'
import { useNotification } from '@/features/notifications/api/useNotification.ts'
import SeverityIcon from '@/features/notifications/components/SeverityIcon.tsx'
import {
  notificationSubtitle,
  notificationTitle,
} from '@/features/notifications/lib/notification-text.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import { formatInstant } from '@/shared/lib/times.ts'
import AccordionCard from '@/shared/ui/AccordionCard.tsx'
import AppPage from '@/shared/ui/AppPage.tsx'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import '@/features/notifications/components/NotificationSummary.css'
import './NotificationDetailPage.css'

function NotFound() {
  return (
    <Block className="text-align-center">
      <p>{NOT_FOUND_TEXT}</p>
      <Button tonal round back>
        Tilbake
      </Button>
    </Block>
  )
}

// A message with a link and a code the user must act on: it stays in the summary, never folded away
// in the technical details.
const ACTIONABLE_CODE: AppNotification['code'] = 'JLR_APPROVAL_REQUIRED'

function NotificationDetail({ id }: { id: number }) {
  const { state, reload, toggleRead, busy, markFailed } = useNotification(id)
  const today = todayInOslo()
  const notification = state.status === 'ready' ? state.notification : undefined
  const isRead = notification?.readTime != null
  const title = notification ? notificationTitle(notification) : ''
  const subtitle = notification ? notificationSubtitle(notification) : ''
  // The summary shows the message of a message to people and an actionable one, unless it is
  // already the title (a code this app does not know), so it is never written twice there.
  const summaryMessage =
    notification &&
    (notification.category === 'FUNCTIONAL' || notification.code === ACTIONABLE_CODE) &&
    notification.message !== title
      ? notification.message
      : undefined
  const technical = notification?.category === 'TECHNICAL'
  // Not for the approval message (it is in the summary) and not when the message is only the title
  // again (a code this app does not know) and there is no exception type to add.
  const showDetails =
    technical &&
    notification.code !== ACTIONABLE_CODE &&
    (notification.causeType !== null || notification.message !== title)

  // The facts under the summary. Built as a list, not as JSX inside a fragment: Framework7's `List`
  // only wraps the rows of its own children, and a fragment hides them from it.
  const facts: [string, string][] = []
  if (notification) {
    const time = (instant: string) => formatInstant(instant, today)
    if (technical && notification.occurrenceCount > 1) {
      facts.push(
        ['Forekomster', String(notification.occurrenceCount)],
        ['Første gang', time(notification.firstOccurredTime)],
        ['Siste gang', time(notification.lastOccurredTime)],
      )
    } else {
      facts.push(['Tidspunkt', time(notification.lastOccurredTime)])
    }
    if (technical && notification.status === 'RESOLVED' && notification.resolvedTime) {
      facts.push(['Løst', time(notification.resolvedTime)])
    }
  }

  return (
    <AppPage name="notification" onRefresh={reload}>
      <Navbar title="Varsel" backLink="Tilbake" />
      {state.status === 'loading' && <NotificationDetailSkeleton />}
      {state.status === 'error' && (
        <ErrorState
          message={LOAD_FAILED_TEXT}
          onRetry={() => {
            void reload()
          }}
        />
      )}
      {state.status === 'notFound' && <NotFound />}
      {notification && (
        <>
          <Block strong inset className="notification-summary">
            <SeverityIcon
              severity={notification.severity}
              resolved={notification.status === 'RESOLVED'}
            />
            <div className="notification-summary-text">
              <strong className="notification-summary-title">{title}</strong>
              {subtitle && <span className="notification-summary-subtitle">{subtitle}</span>}
              {summaryMessage && (
                <p className="notification-summary-message">
                  <LinkedText text={summaryMessage} />
                </p>
              )}
            </div>
          </Block>
          <List strong inset>
            {facts.map(([label, value]) => (
              <ListItem key={label} title={label} after={value} />
            ))}
          </List>
          {showDetails && (
            <AccordionCard title="Tekniske detaljer" subtitle={notification.causeType ?? undefined}>
              <div className="notification-error">
                <span className="notification-error-label">Feilmelding</span>
                <p className="notification-error-message">{notification.message}</p>
              </div>
            </AccordionCard>
          )}
          {markFailed && (
            <div role="alert">
              <Block className="text-align-center">
                <p>{MARK_FAILED_TEXT}</p>
              </Block>
            </div>
          )}
          <Block>
            <Button
              tonal
              round
              disabled={busy}
              // The label stays while a preloader replaces the text.
              aria-label={isRead ? 'Marker som ulest' : 'Marker som lest'}
              onClick={() => {
                void toggleRead()
              }}
            >
              {busy ? <Preloader size={20} /> : isRead ? 'Marker som ulest' : 'Marker som lest'}
            </Button>
          </Block>
        </>
      )}
    </AppPage>
  )
}

// One notification, from `/varsler/:id/`. A link (a future push) can open it directly, so it reads
// the notification by id instead of taking it from the list.
export default function NotificationDetailPage({
  f7route,
}: {
  f7route: { params: Record<string, string> }
}) {
  const id = f7route.params.id
  // Digits only: anything else is a hand-made route, and the API would answer 400.
  const number = Number(id)
  // A page per id: nothing of one notification (the answers, the busy state) carries over.
  return /^\d+$/.test(id) && Number.isSafeInteger(number) ? (
    <NotificationDetail key={id} id={number} />
  ) : (
    <AppPage name="notification">
      <Navbar title="Varsel" backLink="Tilbake" />
      <NotFound />
    </AppPage>
  )
}
