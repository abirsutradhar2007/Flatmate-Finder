import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/authContext.js'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'
import LoadingIndicator from './ui/LoadingIndicator.jsx'

export function ProfileCheckError() {
  const { profileError, refreshProfile } = useAuth()

  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <div className="w-full max-w-md space-y-4">
        <ErrorMessage>
          {profileError?.message || 'Your profile could not be verified. Please try again.'}
        </ErrorMessage>
        <Button className="w-full" onClick={refreshProfile}>
          Retry profile check
        </Button>
      </div>
    </main>
  )
}

export default function ProtectedRoute({ allowIncompleteProfile = false }) {
  const location = useLocation()
  const {
    authError,
    authLoading,
    profileStatus,
    user,
  } = useAuth()

  if (authLoading) {
    return <LoadingIndicator label="Checking your session" />
  }

  if (authError) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6">
        <ErrorMessage className="max-w-md">
          Authentication could not be verified. Please refresh the page and try again.
        </ErrorMessage>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (profileStatus === 'idle' || profileStatus === 'loading') {
    return <LoadingIndicator label="Checking your profile" />
  }

  if (profileStatus === 'error') {
    return <ProfileCheckError />
  }

  if (profileStatus === 'missing' && !allowIncompleteProfile) {
    return <Navigate to="/onboarding" replace />
  }

  if (profileStatus === 'complete' && allowIncompleteProfile) {
    return <Navigate state={location.state} to="/discover" replace />
  }

  return <Outlet />
}
