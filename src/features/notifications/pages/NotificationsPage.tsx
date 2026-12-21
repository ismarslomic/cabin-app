import { Block, BlockTitle, Link, Navbar, NavRight } from 'framework7-react'
import { useState } from 'react'
import {
  EMPTY_TEXTS,
  LIST_LOAD_FAILED_TEXT,
  MARK_ALL_FAILED_TEXT,
} from '@/features/notifications/api/error-texts.ts'
import { markAllNotificationsRead } from '@/features/notifications/api/notifications-api.ts'
import type { NotificationFilter } from '@/features/notifications/api/types.ts'
import { useNotifications } from '@/features/notifications/api/useNotifications.ts'
import NotificationRow from '@/features/notifications/components/NotificationRow.tsx'
import NotificationsSkeleton from '@/features/notifications/components/NotificationsSkeleton.tsx'
import { sectionsOf } from '@/features/notifications/lib/notification-sections.ts'
import { classifyFailure } from '@/shared/lib/api-error.ts'
import { todayInOslo } from '@/shared/lib/dates.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import ErrorState from '@/shared/ui/ErrorState.tsx'
import { handleCommonFailure, showFailureToast } from '@/shared/ui/failure-feedback.ts'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'

const SEGMENTS = ['Aktuelt', 'Uleste', 'Alle'] as const
const FILTERS: Record<(typeof SEGMENTS)[number], NotificationFilter> = {
  Aktuelt: 'current',
  Uleste: 'unread',
  Alle: 'all',
}

export default function NotificationsPage() {
  // The page stays mounted under the detail, so the chosen segment survives going there and back.
  const [segment, setSegment] = useState<(typeof SEGMENTS)[number]>('Aktuelt')
  const filter = FILTERS[segment]
  const { state, reload } = useNotifications(filter)
  const [marking, setMarking] = useState(false)
  // Computed here so every card of a render agrees on what "today" is.
  const today = todayInOslo()
  const sections = state.status === 'ready' ? sectionsOf(state.notifications, filter) : []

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
            disabled={marking}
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
      {state.status === 'ready' && sections.length === 0 && (
        <Block strong inset className="text-align-center color-gray">
          {EMPTY_TEXTS[filter]}
        </Block>
      )}
      {sections.map((section) => (
        <section key={section.key}>
          <BlockTitle>{`${section.title} (${section.notifications.length})`}</BlockTitle>
          {section.notifications.map((item) => (
            <NotificationRow key={item.id} notification={item} today={today} />
          ))}
        </section>
      ))}
    </AppPage>
  )
}
