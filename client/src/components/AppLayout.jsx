import {
  CaretRight,
  ChatCircleDots,
  Compass,
  Heart,
  PaperPlaneTilt,
  SignOut,
  UserCircle,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/authContext.js'
import NotificationBell from './NotificationBell.jsx'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'
import ProfileAvatar from './ui/ProfileAvatar.jsx'

const navigation = [
  { label: 'Discover', to: '/discover', icon: Compass },
  { label: 'Requests', to: '/requests', icon: PaperPlaneTilt },
  { label: 'Matches', to: '/matches', icon: Heart },
  { label: 'Chats', to: '/chats', icon: ChatCircleDots },
  { label: 'Profile', to: '/profile', icon: UserCircle },
]

const sectionTitles = [
  { match: '/discover', title: 'Home & Discover' },
  { match: '/requests', title: 'Connection Requests' },
  { match: '/matches', title: 'Your Matches' },
  { match: '/chats', title: 'Messages' },
  { match: '/profile', title: 'Your Profile' },
  { match: '/onboarding', title: 'Complete Your Profile' },
]

const availabilityDotClasses = {
  active: 'bg-success',
  paused: 'bg-cta',
  found: 'bg-primary',
}

function getSectionTitle(pathname) {
  return sectionTitles.find((item) => pathname.startsWith(item.match))?.title ?? 'Flatmate Finder'
}

function NavigationLinks({ mobile = false }) {
  return navigation.map(({ icon: Icon, label, to }) => (
    <NavLink
      className={({ isActive }) => (
        `flex items-center ${mobile ? 'min-w-0 flex-col gap-1 rounded-xl px-1 py-2 text-[0.68rem]' : 'gap-3 rounded-xl px-3.5 py-2.5 text-sm'} font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          isActive
            ? 'bg-primary text-accent shadow-sm'
            : 'text-text-secondary hover:bg-white/75 hover:text-accent'
        }`
      )}
      key={to}
      to={to}
    >
      <Icon aria-hidden="true" size={mobile ? 21 : 22} weight="duotone" />
      <span className="truncate">{label}</span>
    </NavLink>
  ))
}

export default function AppLayout() {
  const location = useLocation()
  const { authActionLoading, logout, profile, user } = useAuth()
  const [logoutError, setLogoutError] = useState('')

  const displayName = profile?.name?.trim()
    || user?.email?.split('@')[0]
    || 'Your profile'
  const profileSubtitle = profile
    ? [
      profile.availabilityStatus
        ? `${profile.availabilityStatus.charAt(0).toUpperCase()}${profile.availabilityStatus.slice(1)}`
        : null,
      profile.city
        ? `${profile.city.charAt(0).toUpperCase()}${profile.city.slice(1)}`
        : null,
    ].filter(Boolean).join(' · ') || 'View profile'
    : 'Complete setup'
  const statusDotClass = availabilityDotClasses[profile?.availabilityStatus] ?? 'bg-accent/35'
  const isProfilePage = location.pathname.startsWith('/profile')
  const sectionTitle = getSectionTitle(location.pathname)

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
    } catch (error) {
      setLogoutError(error.message)
    }
  }

  return (
    <div className="min-h-screen md:flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-accent/10 bg-white/70 px-5 py-6 backdrop-blur-md md:sticky md:top-0 md:flex md:h-screen md:flex-col">
        <Link
          className="mb-8 flex items-center gap-3 rounded-xl text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          to="/discover"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-hover font-display text-lg font-bold text-background shadow-sm">
            F
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-base font-extrabold tracking-tight text-accent">
              Flatmate Finder
            </span>
            <span className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
              Smart Co-Living
            </span>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="grid gap-1.5">
          <NavigationLinks />
        </nav>

        <div className="mt-auto grid gap-4 pt-6">
          <div className="rounded-2xl border border-accent/10 bg-surface/45 p-3.5">
            <p className="font-display text-sm font-medium leading-snug text-accent">
              &ldquo;Good living starts with the right roommate.&rdquo;
            </p>
            <p className="mt-1 text-[0.7rem] font-medium text-text-secondary">
              Your email stays private until you connect.
            </p>
          </div>
          <Button
            className="w-full gap-2"
            disabled={authActionLoading}
            onClick={handleLogout}
            variant="outline"
          >
            <SignOut aria-hidden="true" size={17} weight="bold" />
            <span>{authActionLoading ? 'Signing out...' : 'Sign out'}</span>
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col pb-20 md:pb-0">
        {/* Sticky Top Header Bar (Desktop + Mobile) with Profile Chip on Right Upper Side */}
        <header className="sticky top-0 z-20 border-b border-accent/10 bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            {/* Left: Brand on mobile, Page Context on desktop */}
            <Link
              className="inline-flex items-center gap-2 rounded-lg text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent md:hidden"
              to="/discover"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-hover font-display text-sm font-bold text-background shadow-sm">
                F
              </span>
              <span className="font-extrabold tracking-tight">Flatmate Finder</span>
            </Link>

            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <span className="h-2 w-2 rounded-full bg-cta" aria-hidden="true" />
              <p className="truncate text-sm font-bold text-accent">{sectionTitle}</p>
            </div>

            {/* Right Upper Side: Notifications Bell + User's own Profile Photo Pill */}
            <div className="flex items-center gap-2">
              <NotificationBell />
              <Link
                aria-label={`Open your profile (${displayName})`}
                className={`group flex min-w-0 items-center gap-2.5 rounded-2xl border px-2 py-1.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:pr-3 ${
                  isProfilePage
                    ? 'border-accent/25 bg-primary/80 shadow-sm'
                    : 'border-accent/12 bg-white/80 hover:border-accent/25 hover:bg-white hover:shadow-sm'
                }`}
                to={profile ? '/profile' : '/onboarding'}
              >
                <div className="relative shrink-0">
                  <ProfileAvatar
                    className="size-9 rounded-xl text-xs"
                    name={displayName}
                    size="sm"
                    src={profile?.photoUrl}
                    zoomable={false}
                  />
                  {profile && (
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white ${statusDotClass}`}
                    />
                  )}
                </div>
                <div className="hidden min-w-0 text-left sm:block">
                  <p className="max-w-[10rem] truncate text-sm font-bold leading-tight text-accent">
                    {displayName}
                  </p>
                  <p className="max-w-[10rem] truncate text-[0.7rem] font-medium leading-tight text-text-secondary">
                    {profileSubtitle}
                  </p>
                </div>
                <CaretRight
                  aria-hidden="true"
                  className="hidden text-text-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-accent sm:block"
                  size={14}
                  weight="bold"
                />
              </Link>

              <Button
                aria-label="Sign out"
                className="min-h-10 px-2.5 py-1.5 text-xs md:hidden"
                disabled={authActionLoading}
                onClick={handleLogout}
                variant="outline"
              >
                <SignOut aria-hidden="true" size={17} weight="bold" />
              </Button>
            </div>
          </div>
        </header>

        {logoutError && (
          <ErrorMessage className="mx-4 mt-4 sm:mx-6 lg:mx-8">
            {logoutError}
          </ErrorMessage>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-accent/15 bg-background/95 px-1 pb-2 pt-1 backdrop-blur md:hidden"
      >
        <NavigationLinks mobile />
      </nav>
    </div>
  )
}
