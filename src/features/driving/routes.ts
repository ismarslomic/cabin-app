import type { Router } from 'framework7/types'
import DrivingPage from '@/features/driving/pages/DrivingPage.tsx'
import VisitDetailPage from '@/features/driving/pages/VisitDetailPage.tsx'

export const drivingRoutes: Router.RouteParameters[] = [
  { path: '/kjoring/', component: DrivingPage },
  { path: '/kjoring/:year/:id/', component: VisitDetailPage },
]
