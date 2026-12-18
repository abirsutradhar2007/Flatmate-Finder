import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/authContext.js'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'
import TextInput from './ui/TextInput.jsx'

function validateCredentials(email, password, isSignup) {
  const errors = {}
  const normalizedEmail = email.trim()

  if (!normalizedEmail) {
    errors.email = 'Email is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!password) {
    errors.password = 'Password is required.'
  } else if (isSignup && password.length < 6) {
    errors.password = 'Use at least 6 characters.'
  }

  return errors
}

export default function AuthForm({ mode }) {
  const isSignup = mode === 'signup'
  const navigate = useNavigate()
  const location = useLocation()
  const {
    authActionLoading,
    authError,
    authLoading,
    login,
    refreshProfile,
    signup,
  } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [profileCheckFailed, setProfileCheckFailed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkingProfile, setCheckingProfile] = useState(false)
  const submitLock = useRef(false)

  function continueToProfileDestination(result) {
    if (result.status === 'complete') {
      const requestedPath = location.state?.from
      const isInternalPath = typeof requestedPath?.pathname === 'string'
        && requestedPath.pathname.startsWith('/')
        && !requestedPath.pathname.startsWith('//')
        && !['/login', '/signup', '/onboarding'].includes(requestedPath.pathname)
      navigate(
        isInternalPath
          ? {
            pathname: requestedPath.pathname,
            search: requestedPath.search ?? '',
            hash: requestedPath.hash ?? '',
          }
          : '/discover',
        { replace: true },
      )
      return true
    }
    if (result.status === 'missing') {
      navigate('/onboarding', { replace: true })
      return true
    }
    return false
  }

  async function retryProfileCheck() {
    if (submitLock.current) {
      return
    }

    submitLock.current = true
    setCheckingProfile(true)
    setFormError('')
    setProfileCheckFailed(false)
    try {
      const result = await refreshProfile()
      if (!continueToProfileDestination(result)) {
        setFormError(result.error?.message || 'Your profile could not be checked. Please retry.')
        setProfileCheckFailed(true)
      }
    } finally {
      setCheckingProfile(false)
      submitLock.current = false
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitLock.current) {
      return
    }

    const errors = validateCredentials(email, password, isSignup)
    setFieldErrors(errors)
    setFormError('')
    setProfileCheckFailed(false)
    if (Object.keys(errors).length > 0) {
      return
    }

    submitLock.current = true
    setIsSubmitting(true)
    try {
      const submitAuth = isSignup ? signup : login
      await submitAuth(email.trim(), password)
      setCheckingProfile(true)

      const result = await refreshProfile()
      if (!continueToProfileDestination(result)) {
        setFormError(result.error?.message || 'Your profile could not be checked. Please retry.')
        setProfileCheckFailed(true)
      }
    } catch (error) {
      setFormError(error.message)
    } finally {
      setIsSubmitting(false)
      setCheckingProfile(false)
      submitLock.current = false
    }
  }

  const busy = authLoading || authActionLoading || isSubmitting || checkingProfile

  return (
    <section className="rounded-card border border-accent/10 bg-white/80 p-5 shadow-panel sm:p-8">
      <header className="mb-6 space-y-2">
        <h1 className="text-2xl font-bold text-accent">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-sm leading-6 text-text-secondary">
          {isSignup
            ? 'Use your email to get started with Flatmate Finder.'
            : 'Sign in to continue to your Flatmate Finder account.'}
        </p>
      </header>

      {authError && (
        <ErrorMessage className="mb-4">
          Authentication could not be initialized. Refresh the page and try again.
        </ErrorMessage>
      )}
      {formError && <ErrorMessage className="mb-4">{formError}</ErrorMessage>}

      <form className="grid gap-5" noValidate onSubmit={handleSubmit}>
        <TextInput
          autoComplete="email"
          error={fieldErrors.email}
          label="Email"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
        <TextInput
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          error={fieldErrors.password}
          helperText={isSignup ? 'Use at least 6 characters.' : undefined}
          label="Password"
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
        <Button className="w-full" disabled={busy || Boolean(authError)} type="submit">
          {checkingProfile
            ? 'Checking your profile...'
            : isSubmitting
              ? (isSignup ? 'Creating account...' : 'Signing in...')
              : (isSignup ? 'Create account' : 'Sign in')}
        </Button>
      </form>

      {profileCheckFailed && formError && !isSubmitting && !checkingProfile && (
        <Button
          className="mt-3 w-full"
          disabled={busy}
          onClick={retryProfileCheck}
          variant="outline"
        >
          Retry profile check
        </Button>
      )}

      <p className="mt-6 text-center text-sm text-text-secondary">
        {isSignup ? 'Already have an account?' : 'New to Flatmate Finder?'}{' '}
        <Link
          className="font-semibold text-accent underline decoration-cta decoration-2 underline-offset-4 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          to={isSignup ? '/login' : '/signup'}
        >
          {isSignup ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </section>
  )
}
