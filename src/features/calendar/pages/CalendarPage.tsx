import { Navbar } from 'framework7-react'
import { useState } from 'react'
import { ProfileNavRight } from '@/features/profile/index.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import Placeholder from '@/shared/ui/Placeholder.tsx'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'

const VIEWS = ['Måned', 'Liste', 'År'] as const

export default function CalendarPage() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Måned')

  return (
    <AppPage name="calendar">
      <Navbar title="Kalender" large transparent>
        <ProfileNavRight />
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />
      </Navbar>
      <Placeholder title="Kalender" />
      <Placeholder title="Besøk" />
    </AppPage>
  )
}
