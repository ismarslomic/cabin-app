import { describe, expect, it } from 'vitest'
import { tabForPath, tabs, tabsFor } from '@/app/tabs.ts'

const ids = (list: ReturnType<typeof tabsFor>) => list.map((tab) => tab.id)

describe('tabsFor', () => {
  it('gives every tab to a family user and an admin', () => {
    expect(tabsFor('FAMILY_USER')).toEqual(tabs)
    expect(tabsFor('ADMIN')).toEqual(tabs)
  })

  it('leaves out Kjøring for a guest user', () => {
    expect(ids(tabsFor('GUEST_USER'))).toEqual(['view-home', 'view-calendar', 'view-statistics'])
  })

  it('leaves out Kjøring while the role is not known', () => {
    expect(ids(tabsFor(undefined))).toEqual(['view-home', 'view-calendar', 'view-statistics'])
  })
})

describe('tabForPath', () => {
  it('finds the tab of a path, with or without the trailing slash', () => {
    expect(tabForPath('/kjoring/').id).toBe('view-driving')
    expect(tabForPath('/kjoring').id).toBe('view-driving')
  })

  it('falls back to the first available tab', () => {
    expect(tabForPath('/finnes-ikke/').id).toBe('view-home')
    expect(tabForPath('/kjoring/', tabsFor('GUEST_USER')).id).toBe('view-home')
  })
})
