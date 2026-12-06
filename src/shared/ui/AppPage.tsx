import { Page } from 'framework7-react'
import type { ComponentProps } from 'react'
import { refreshApp } from '@/shared/lib/app-refresh.ts'
import { runUserAction } from '@/shared/lib/http.ts'

type AppPageProps = ComponentProps<typeof Page> & {
  /** Page-specific part of a pull-to-refresh (e.g. reload the page's data); runs next to the update check. */
  onRefresh?: () => void | Promise<void>
}

// A Framework7 Page with pull-to-refresh: pulling down checks for a new version of the app, and
// runs the page's own `onRefresh` if it has one. It counts as a user action, so an expired session
// is answered with the login even right after an automatic reload.
export default function AppPage({ onRefresh, ...props }: AppPageProps) {
  return (
    <Page
      ptr
      onPtrRefresh={(done: () => void) => {
        void runUserAction(() => Promise.all([refreshApp(), onRefresh?.()])).finally(done)
      }}
      {...props}
    />
  )
}
