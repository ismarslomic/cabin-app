import { Link, NavRight } from 'framework7-react'
import type { ReactNode } from 'react'
import Avatar from '@/features/profile/components/Avatar.tsx'
import { useProfile } from '@/features/profile/api/profile-store.ts'
import './ProfileNavRight.css'

// The avatar in the top right corner of a navbar; opens the profile page. Must be a child of <Navbar>.
// `children` (more links, such as a "+") sit before the avatar in the same glass capsule: a navbar
// has one NavRight, so a page never adds a second one.
export default function ProfileNavRight({ children }: { children?: ReactNode }) {
  const { profile } = useProfile()

  return (
    <NavRight>
      {children}
      <Link href="/profil/" aria-label="Profil" className="profile-nav-link">
        <Avatar avatarUrl={profile?.avatarUrl} size={32} />
      </Link>
    </NavRight>
  )
}
