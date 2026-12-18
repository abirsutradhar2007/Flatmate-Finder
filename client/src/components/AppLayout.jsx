import {
  ChatCircleDots,
  Compass,
  Heart,
  PaperPlaneTilt,
  UserCircle,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/authContext.js'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'

const navigation = [
  { label: 'Discover', to: '/discover', icon: Compass },
  { label: 'Requests', to: '/requests', icon: PaperPlaneTilt },
  { label: 'Matches', to: '/matches', icon: Heart },
  { label: 'Chats', to: '/chats', icon: ChatCircleDots },
  { label: 'Profile', to: '/profile', icon: UserCircle },
]

function NavigationLinks({ mobile = false }) {
  return navigation.map(({ icon: Icon, label, to }) => (
    <NavLink
      className={({ isActive }) => (
        `flex items-center ${mobile ? 'min-w-0 flex-col gap-1 rounded-xl px-1 py-2 text-[0.68rem]' : 'gap-3 rounded-xl px-3 py-3 text-sm'} font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          isActive
            ? 'bg-primary text-accent'
            : 'text-text-secondary hover:bg-white/70 hover:text-accent'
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
  const { authActionLoading, logout } = useAuth()
  const [logoutError, setLogoutError] = useState('')

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
    } catch (error) {
      setLogoutError(error.message)
    }
  }

  return (
    <div className="min-h-screen bg-background md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-accent/10 bg-white/60 px-5 py-7 md:flex md:flex-col">
        <Link
          className="mb-10 flex items-center gap-3 rounded-lg text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          to="/"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-accent font-bold text-background">
            F
          </span>
          <span className="text-lg font-bold">Flatmate Finder</span>
        </Link>
        <nav aria-label="Main navigation" className="grid gap-2">
          <NavigationLinks />
        </nav>
        <div className="mt-auto grid gap-4 pt-8">
          <p className="text-xs leading-5 text-text-secondary">
            Find a place and people who feel like home.
          </p>
          <Button
            className="w-full"
            disabled={authActionLoading}
            onClick={handleLogout}
            variant="outline"
          >
            {authActionLoading ? 'Signing out...' : 'Sign out'}
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="flex items-center justify-between border-b border-accent/10 bg-white/50 px-4 py-3 md:hidden">
          <Link
            className="inline-flex items-center gap-2 rounded-lg text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            to="/"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-sm font-bold text-background">
              F
            </span>
            <span className="font-bold">Flatmate Finder</span>
          </Link>
          <Button
            className="min-h-9 px-3 py-1.5 text-xs"
            disabled={authActionLoading}
            onClick={handleLogout}
            variant="outline"
          >
            {authActionLoading ? 'Signing out...' : 'Sign out'}
          </Button>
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

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-accent/15 bg-background/95 px-1 pb-2 pt-1 backdrop-blur md:hidden"
      >
        <NavigationLinks mobile />
      </nav>
    </div>
  )
}
