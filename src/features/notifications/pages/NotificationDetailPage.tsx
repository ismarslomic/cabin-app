import { Block, Button, List, ListItem, Navbar, Preloader } from 'framework7-react'
import LinkedText from '@/features/notifications/components/LinkedText.tsx'
import {
  LOAD_FAILED_TEXT,
  MARK_FAILED_TEXT,
  NOT_FOUND_TEXT,
} from '@/features/notifications/api/error-texts.ts'
import { useNotification } from '@/features/notifications/api/useNotification.ts'
import { notificationTitle } from '@/features/notifications/lib/notification-text.ts'
import { useProfile } from '@/features/profile/index.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import { formatInstant } from '@/shared/lib/times.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import ErrorState from '@/shared/ui/ErrorState.tsx'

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

function NotificationDetail({ id }: { id: number }) {
  const { state, reload, toggleRead, busy, markFailed } = useNotification(id)
  const { profile } = useProfile()
  const today = todayInOslo()
  const notification = state.status === 'ready' ? state.notification : undefined
  const isRead = notification?.readTime != null

  return (
    <AppPage name="notification" onRefresh={reload}>
      <Navbar title="Varsel" backLink="Tilbake" />
      {state.status === 'loading' && (
        <Block className="text-align-center">
          <Preloader />
        </Block>
      )}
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
          <Block strong inset>
            {/* A code this app does not know shows the message as its title: not twice. */}
            {notificationTitle(notification) !== notification.message && (
              <p>
                <strong>{notificationTitle(notification)}</strong>
              </p>
            )}
            <LinkedText text={notification.message} />
          </Block>
          <List strong inset>
            <ListItem title="Status" after={notification.status === 'OPEN' ? 'Åpen' : 'Løst'} />
            <ListItem title="Antall ganger" after={String(notification.occurrenceCount)} />
            <ListItem
              title="Første gang"
              after={formatInstant(notification.firstOccurredTime, today)}
            />
            <ListItem
              title="Siste gang"
              after={formatInstant(notification.lastOccurredTime, today)}
            />
            {notification.resolvedTime && (
              <ListItem
                title="Løst tidspunkt"
                after={formatInstant(notification.resolvedTime, today)}
              />
            )}
            {/* The exception class is for the admins who fix the problem, not for everyone. */}
            {profile?.role === 'ADMIN' && notification.causeType && (
              <ListItem title="Feiltype" after={notification.causeType} />
            )}
          </List>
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
  // A page per id: nothing of one notification (the automatic mark, the answers) carries over.
  return /^\d+$/.test(id) && Number.isSafeInteger(number) ? (
    <NotificationDetail key={id} id={number} />
  ) : (
    <AppPage name="notification">
      <Navbar title="Varsel" backLink="Tilbake" />
      <NotFound />
    </AppPage>
  )
}
