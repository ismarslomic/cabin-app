import { CalendarDays, Car, ChartColumn, House } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { canSeeDriving } from '@/features/driving/index.ts'
import type { components } from '@/shared/api/schema.ts'

type AppRole = components['schemas']['MeResponse']['role']

export interface TabDefinition {
  id: string
  label: string
  url: string
  icon: LucideIcon
  /** Which roles get the tab. Without it every role does. The tab exists only once the role is known. */
  access?: (role: AppRole) => boolean
}

export const tabs: TabDefinition[] = [
  { id: 'view-home', label: 'Hjem', url: '/', icon: House },
  { id: 'view-calendar', label: 'Kalender', url: '/kalender/', icon: CalendarDays },
  { id: 'view-statistics', label: 'Statistikk', url: '/statistikk/', icon: ChartColumn },
  { id: 'view-driving', label: 'Kjøring', url: '/kjoring/', icon: Car, access: canSeeDriving },
]

/**
 * The tabs a user gets: those without an `access` rule, and those whose rule accepts the role.
 * While the role is not known (`undefined`) only the tabs without a rule are there, so a tab the
 * API would refuse (a guest user's Kjøring) never shows up for a moment.
 *
 * @example
 * tabsFor('GUEST_USER').map((tab) => tab.id) // ['view-home', 'view-calendar', 'view-statistics']
 */
export function tabsFor(role: AppRole | undefined): TabDefinition[] {
  return tabs.filter((tab) => !tab.access || (role !== undefined && tab.access(role)))
}

/** The tab whose root path matches the browser URL, or the first tab when none does. */
export function tabForPath(pathname: string, available: TabDefinition[] = tabs): TabDefinition {
  const normalized = pathname.endsWith('/') ? pathname : `${pathname}/`
  return available.find((tab) => tab.url === normalized) ?? available[0]
}
