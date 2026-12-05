import { Navbar } from 'framework7-react'
import { useState } from 'react'
import { ProfileNavRight } from '@/features/profile/index.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import Placeholder from '@/shared/ui/Placeholder.tsx'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'

const VIEWS = ['År', 'Gjester', 'Kjøring'] as const

export default function StatisticsPage() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('År')

  return (
    <AppPage name="statistics">
      <Navbar title="Statistikk" large transparent>
        <ProfileNavRight />
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />
      </Navbar>
      <Placeholder title="Nøkkeltall" />
      <Placeholder title="Dager på hytta per måned" />
      <Placeholder title="Gjester" />
    </AppPage>
  )
}
