import { screen } from '@testing-library/react'
import { Navbar, NavRight, Page } from 'framework7-react'
import { afterEach, describe, expect, it } from 'vitest'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import ProfileNavLink from '@/features/profile/components/ProfileNavLink.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

describe('ProfileNavLink', () => {
  afterEach(() => {
    resetProfileStore()
  })

  it('has the profile link', async () => {
    renderWithF7(
      <Page>
        <Navbar title="Test">
          <NavRight>
            <ProfileNavLink />
          </NavRight>
        </Navbar>
      </Page>,
    )

    expect(await screen.findByRole('link', { name: 'Profil' })).toHaveAttribute('href', '/profil/')
  })
})
