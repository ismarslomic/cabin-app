import { Link } from 'framework7-react'
import Avatar from '@/features/profile/components/Avatar.tsx'
import { useProfile } from '@/features/profile/api/profile-store.ts'
import './ProfileNavLink.css'

// The avatar link of a navbar; opens the profile page. Put it in the page's <NavRight>.
export default function ProfileNavLink() {
  const { profile } = useProfile()

  return (
    <Link href="/profil/" aria-label="Profil" className="profile-nav-link">
      <Avatar avatarUrl={profile?.avatarUrl} size={32} />
    </Link>
  )
}
