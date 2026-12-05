import { screen } from '@testing-library/react'
import { Navbar, Page } from 'framework7-react'
import { afterEach, describe, expect, it } from 'vitest'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import ProfileNavRight from '@/features/profile/components/ProfileNavRight.tsx'
import { renderWithF7 } from '@/test/render-f7.tsx'

describe('ProfileNavRight', () => {
  afterEach(() => {
    resetProfileStore()
  })

  it('has the profile link', async () => {
    renderWithF7(
      <Page>
        <Navbar title="Test">
          <ProfileNavRight />
        </Navbar>
      </Page>,
    )

    expect(await screen.findByRole('link', { name: 'Profil' })).toHaveAttribute('href', '/profil/')
  })
})
