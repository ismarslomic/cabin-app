import { Navbar } from 'framework7-react'
import { useState } from 'react'
import { ProfileNavRight } from '@/features/profile/index.ts'
import AppPage from '@/shared/ui/AppPage.tsx'
import Placeholder from '@/shared/ui/Placeholder.tsx'
import ViewSwitcher from '@/shared/ui/ViewSwitcher.tsx'

const VIEWS = ['År', 'Turer', 'Kjøretøy'] as const

export default function DrivingPage() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('År')

  return (
    <AppPage name="driving">
      <Navbar title="Kjøring" large transparent>
        <ProfileNavRight />
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />
      </Navbar>
      <Placeholder title="Nøkkeltall" />
      <Placeholder title="Kart" />
      <Placeholder title="Siste turer" />
    </AppPage>
  )
}
