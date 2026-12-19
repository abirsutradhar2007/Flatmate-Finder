import { ArrowRight, LockKey, ShieldCheck } from '@phosphor-icons/react'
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
    <section
      className="relative overflow-hidden rounded-[1.75rem] border border-accent/12 bg-white/90 p-6 shadow-[var(--shadow-elevated)] backdrop-blur-xl sm:p-8"
      id="auth-card"
    >
      {/* Subtle decorative warm accent bar */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary via-cta to-accent"
      />

      {/* Mode toggle tabs */}
      <div
        aria-label="Account access mode"
        className="mb-6 grid grid-cols-2 rounded-2xl bg-background/90 p-1 ring-1 ring-accent/10"
        role="tablist"
      >
        <Link
          aria-selected={!isSignup}
          className={`flex items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            !isSignup
              ? 'bg-white text-accent shadow-sm ring-1 ring-accent/10'
              : 'text-text-secondary hover:text-accent'
          }`}
          role="tab"
          to="/login"
        >
          Sign in
        </Link>
        <Link
          aria-selected={isSignup}
          className={`flex items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            isSignup
              ? 'bg-white text-accent shadow-sm ring-1 ring-accent/10'
              : 'text-text-secondary hover:text-accent'
          }`}
          role="tab"
          to="/signup"
        >
          Create account
        </Link>
      </div>

      <header className="mb-6 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary">
          <LockKey aria-hidden="true" size={14} weight="duotone" />
          <span>{isSignup ? 'Start your search' : 'Member access'}</span>
        </div>
        <h2 className="font-display text-3xl font-semibold tracking-tight text-accent">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h2>
        <p className="text-sm leading-6 text-text-secondary">
          {isSignup
            ? 'Join Flatmate Finder to discover compatible roommates and curated homes.'
            : 'Sign in to check your matches, messages, and saved spaces.'}
        </p>
      </header>

      {authError && (
        <ErrorMessage className="mb-4">
          Authentication could not be initialized. Refresh the page and try again.
        </ErrorMessage>
      )}
      {formError && <ErrorMessage className="mb-4">{formError}</ErrorMessage>}

      <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
        <TextInput
          autoComplete="email"
          error={fieldErrors.email}
          label="Email"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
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
          placeholder={isSignup ? 'Create a password' : 'Enter your password'}
          required
          type="password"
          value={password}
        />
        <Button
          className="mt-1 w-full gap-2 rounded-xl py-3 text-[0.95rem] font-bold shadow-[0_8px_20px_rgb(241_156_121_/_35%)] transition-transform active:scale-[0.99]"
          disabled={busy || Boolean(authError)}
          type="submit"
        >
          <span>
            {checkingProfile
              ? 'Checking your profile...'
              : isSubmitting
                ? (isSignup ? 'Creating account...' : 'Signing in...')
                : (isSignup ? 'Create account' : 'Sign in')}
          </span>
          {!busy && <ArrowRight aria-hidden="true" size={18} weight="bold" />}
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

      <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-surface/45 px-3 py-2.5 text-xs font-medium text-text-secondary">
        <ShieldCheck aria-hidden="true" className="shrink-0 text-success" size={16} weight="duotone" />
        <span>Your email stays private until you connect.</span>
      </div>

      <p className="mt-5 text-center text-sm text-text-secondary">
        {isSignup ? 'Already have an account?' : 'New to Flatmate Finder?'}{' '}
        <Link
          className="font-semibold text-accent underline decoration-cta decoration-2 underline-offset-4 transition-colors hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          to={isSignup ? '/login' : '/signup'}
        >
          {isSignup ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </section>
  )
}
