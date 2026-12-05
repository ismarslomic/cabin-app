import { screen } from '@testing-library/react'
import { Link, Navbar, Page } from 'framework7-react'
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

  it('puts its children before the avatar in the same NavRight', async () => {
    const { container } = renderWithF7(
      <Page>
        <Navbar title="Test">
          <ProfileNavRight>
            <Link aria-label="Ny">+</Link>
          </ProfileNavRight>
        </Navbar>
      </Page>,
    )

    const extra = await screen.findByRole('link', { name: 'Ny' })
    const profile = screen.getByRole('link', { name: 'Profil' })
    expect(container.querySelectorAll('.navbar .right')).toHaveLength(1)
    expect(extra.parentElement).toBe(profile.parentElement)
    expect(extra.compareDocumentPosition(profile)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
