import { Block, Link, List, ListGroup, ListItem, Navbar, NavRight } from 'framework7-react'
import { useState } from 'react'
import {
  EMPTY_ALL_TEXT,
  EMPTY_UNREAD_TEXT,
  LIST_LOAD_FAILED_TEXT,
  MARK_ALL_FAILED_TEXT,
} from '@/features/notifications/api/error-texts.ts'
import { markAllNotificationsRead } from '@/features/notifications/api/notifications-api.ts'
import type { NotificationFilter } from '@/features/notifications/api/types.ts'
import { useUnreadBadge } from '@/features/notifications/api/unread-badge.ts'
import { useNotifications } from '@/features/notifications/api/useNotifications.ts'
import NotificationRow from '@/features/notifications/components/NotificationRow.tsx'
import NotificationsSkeleton from '@/features/notifications/components/NotificationsSkeleton.tsx'
import { daySectionsOf } from '@/features/notifications/lib/day-sections.ts'
import { classifyFailure } from '@/shared/lib/api-error.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import { handleCommonFailure, showFailureToast } from '@/shared/ui/failure-feedback.ts'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'

const SEGMENTS = ['Alle', 'Uleste'] as const
const FILTERS: Record<(typeof SEGMENTS)[number], NotificationFilter> = {
  Alle: 'all',
  Uleste: 'unread',
}

export default function NotificationsPage() {
  // The page stays mounted under the detail, so the chosen segment survives going there and back.
  const [segment, setSegment] = useState<(typeof SEGMENTS)[number]>('Alle')
  const filter = FILTERS[segment]
  const { state, reload } = useNotifications(filter)
  const { count } = useUnreadBadge()
  const [marking, setMarking] = useState(false)

  const markAll = async () => {
    setMarking(true)
    try {
      await markAllNotificationsRead()
    } catch (error: unknown) {
      const failure = classifyFailure(error)
      // What is the same everywhere (login, no access, no network) is handled; the rest, a
      // failure of an action the user started, is a transient toast.
      if (!handleCommonFailure(failure, { networkToast: true })) {
        showFailureToast(MARK_ALL_FAILED_TEXT)
      }
    } finally {
      setMarking(false)
    }
  }

  return (
    <AppPage name="notifications" onRefresh={reload}>
      <Navbar title="Varsler" backLink="Tilbake">
        <NavRight>
          <Link
            text="Les alle"
            disabled={marking || !count}
            onClick={() => {
              void markAll()
            }}
          />
        </NavRight>
        <ViewSwitcher options={SEGMENTS} value={segment} onChange={setSegment} />
      </Navbar>
      {state.status === 'loading' && <NotificationsSkeleton />}
      {state.status === 'error' && (
        <ErrorState
          message={LIST_LOAD_FAILED_TEXT}
          onRetry={() => {
            void reload()
          }}
        />
      )}
      {state.status === 'ready' && state.notifications.length === 0 && (
        <Block strong inset className="text-align-center color-gray">
          {filter === 'unread' ? EMPTY_UNREAD_TEXT : EMPTY_ALL_TEXT}
        </Block>
      )}
      {state.status === 'ready' && state.notifications.length > 0 && (
        <List strong inset outline={false} className="notification-list">
          {daySectionsOf(state.notifications, todayInOslo()).map((section) => (
            <ListGroup key={section.date}>
              <ListItem groupTitle title={section.label} />
              {section.notifications.map((item) => (
                <NotificationRow key={item.id} notification={item} />
              ))}
            </ListGroup>
          ))}
        </List>
      )}
    </AppPage>
  )
}
