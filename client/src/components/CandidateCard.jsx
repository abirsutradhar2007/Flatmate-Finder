import {
  Briefcase,
  Broom,
  CalendarBlank,
  CheckCircle,
  Compass,
  ForkKnife,
  MapPin,
  PaperPlaneTilt,
  Sparkle,
  Wallet,
  Wind,
} from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { sendConnectionRequest } from '../services/connectionService.js'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'
import ProfileAvatar from './ui/ProfileAvatar.jsx'
import SuccessMessage from './ui/SuccessMessage.jsx'

const foodLabels = {
  vegetarian: 'Vegetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
  no_preference: 'No preference',
}

const smokingLabels = {
  yes: 'Smokes',
  no: 'Non-smoker',
  comfortable_with_smokers: 'Okay with smokers',
}

const cleanlinessLabels = {
  very_clean: 'Very clean',
  moderate: 'Moderate',
  relaxed: 'Relaxed',
}

function formatBudget(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
    : null
}

function formatDate(value) {
  if (!value) {
    return null
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
}

function capitalizeWords(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return ''
  }
  return value
    .trim()
    .split(/(\s+)/)
    .map((part) => (part.length > 0 && /[a-z]/i.test(part[0])
      ? `${part[0].toUpperCase()}${part.slice(1)}`
      : part))
    .join('')
}

function formatScore(value) {
  if (!Number.isFinite(value)) {
    return null
  }
  return Number.isInteger(value) ? `${value}%` : `${Number(value.toFixed(1))}%`
}

function getMatchTheme(score) {
  if (!Number.isFinite(score)) {
    return {
      banner: 'from-background via-white to-white',
      badge: 'bg-surface/80 text-accent ring-accent/15',
      bar: 'from-accent/60 to-accent',
      label: 'Match',
    }
  }
  if (score >= 80) {
    return {
      banner: 'from-primary/60 via-surface/40 to-white',
      badge: 'bg-success/12 text-success ring-success/20',
      bar: 'from-success/80 to-success',
      label: 'Great match',
    }
  }
  if (score >= 55) {
    return {
      banner: 'from-primary/45 via-background/80 to-white',
      badge: 'bg-primary text-accent ring-accent/15',
      bar: 'from-cta to-accent',
      label: 'Good match',
    }
  }
  return {
    banner: 'from-cta/20 via-background/70 to-white',
    badge: 'bg-white text-text-secondary ring-accent/15',
    bar: 'from-cta/85 to-accent/85',
    label: 'Match',
  }
}

function ScoreBreakdown({ compatibility }) {
  const entries = [
    { label: 'Budget', score: compatibility?.budgetScore },
    { label: 'Location', score: compatibility?.locationScore },
    { label: 'Lifestyle', score: compatibility?.lifestyleScore },
  ].filter((entry) => Number.isFinite(entry.score))

  if (entries.length === 0) {
    return null
  }

  return (
    <div className="space-y-2.5 rounded-2xl border border-accent/10 bg-background/65 p-4">
      <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-text-secondary">
        Compatibility breakdown
      </p>
      <dl className="space-y-2.5">
        {entries.map(({ label, score }) => {
          const clamped = Math.max(0, Math.min(100, score))
          const barTone = clamped >= 80
            ? 'from-success/75 to-success'
            : clamped >= 50
              ? 'from-cta to-accent'
              : 'from-accent/55 to-accent/85'
          return (
            <div className="space-y-1" key={label}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <dt className="font-semibold text-text-secondary">{label}</dt>
                <dd className="font-extrabold text-accent">{formatScore(score)}</dd>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-accent/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${barTone} transition-all duration-500`}
                  style={{ width: `${clamped}%` }}
                />
              </div>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

export default function CandidateCard({ candidate }) {
  const [requestState, setRequestState] = useState('idle')
  const [requestError, setRequestError] = useState('')
  const requestLock = useRef(false)
  const compatibility = candidate.compatibility
  const score = compatibility?.totalScore
  const theme = getMatchTheme(score)
  const budgetMin = formatBudget(candidate.budgetMin)
  const budgetMax = formatBudget(candidate.budgetMax)
  const moveInLabel = candidate.moveInDate ? formatDate(candidate.moveInDate) : null
  const canSendRequest = typeof candidate.userId === 'string' && candidate.userId.length > 0

  const lifestyleDetails = [
    candidate.foodPreference && {
      key: 'food',
      icon: ForkKnife,
      label: 'Food',
      value: foodLabels[candidate.foodPreference] ?? candidate.foodPreference,
    },
    candidate.smoking && {
      key: 'smoking',
      icon: Wind,
      label: 'Smoking',
      value: smokingLabels[candidate.smoking] ?? candidate.smoking,
    },
    candidate.cleanliness && {
      key: 'cleanliness',
      icon: Broom,
      label: 'Cleanliness',
      value: cleanlinessLabels[candidate.cleanliness] ?? candidate.cleanliness,
    },
  ].filter(Boolean)

  async function handleSendRequest() {
    if (!canSendRequest || requestState !== 'idle' || requestLock.current) {
      return
    }

    requestLock.current = true
    setRequestState('sending')
    setRequestError('')
    try {
      await sendConnectionRequest(candidate.userId)
      setRequestState('sent')
    } catch (error) {
      setRequestState(error.status === 409 ? 'conflict' : 'idle')
      setRequestError(error.message || 'The request could not be sent. Please try again.')
    } finally {
      requestLock.current = false
    }
  }

  const requestButtonText = {
    idle: 'Send request',
    sending: 'Sending...',
    sent: 'Request sent',
    conflict: 'Request unavailable',
  }[requestState]

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-accent/12 bg-white shadow-[var(--shadow-panel)] transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/25 hover:shadow-[var(--shadow-elevated)]">
      {/* Tinted Editorial Header */}
      <header className={`relative bg-gradient-to-br ${theme.banner} px-5 pb-4 pt-5 sm:px-6 sm:pt-6`}>
        <div className="flex items-start justify-between gap-4">
          <ProfileAvatar
            className="ring-4 ring-white/80"
            name={candidate.name}
            size="lg"
            src={candidate.photoUrl}
          />
          <div className={`inline-flex shrink-0 flex-col items-end rounded-2xl px-3.5 py-2 shadow-sm ring-1 ${theme.badge}`}>
            {Number.isFinite(score) ? (
              <>
                <span className="inline-flex items-center gap-1 text-xl font-extrabold leading-none">
                  <Sparkle aria-hidden="true" size={14} weight="fill" />
                  {formatScore(score)}
                </span>
                <span className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.12em]">
                  {theme.label}
                </span>
              </>
            ) : (
              <span className="text-xs font-semibold">Score unavailable</span>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h3 className="font-display text-2xl font-semibold leading-tight text-accent">
              {candidate.name || 'Flatmate profile'}
            </h3>
            {Number.isFinite(candidate.age) && (
              <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-bold text-text-secondary ring-1 ring-accent/10">
                {candidate.age} yrs
              </span>
            )}
          </div>
          {candidate.occupation && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary">
              <Briefcase aria-hidden="true" className="text-accent/70" size={15} weight="duotone" />
              <span>{capitalizeWords(candidate.occupation)}</span>
            </p>
          )}
        </div>
      </header>

      {/* Body Content */}
      <div className="flex flex-1 flex-col gap-4 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
        {/* Key Details Grid */}
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {candidate.city && (
            <div className="rounded-xl border border-accent/10 bg-background/55 px-3.5 py-2.5">
              <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-text-secondary">
                <MapPin aria-hidden="true" className="text-accent/75" size={13} weight="duotone" />
                <span>City</span>
              </dt>
              <dd className="mt-0.5 text-sm font-bold text-accent">
                {capitalizeWords(candidate.city)}
              </dd>
            </div>
          )}

          <div className="rounded-xl border border-accent/10 bg-background/55 px-3.5 py-2.5">
            <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-text-secondary">
              <Wallet aria-hidden="true" className="text-accent/75" size={13} weight="duotone" />
              <span>Monthly budget</span>
            </dt>
            <dd className="mt-0.5 text-sm font-bold text-accent">
              {budgetMin !== null && budgetMax !== null
                ? `${budgetMin} – ${budgetMax}`
                : 'Not listed'}
            </dd>
          </div>

          {moveInLabel && (
            <div className="rounded-xl border border-accent/10 bg-background/55 px-3.5 py-2.5">
              <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-text-secondary">
                <CalendarBlank aria-hidden="true" className="text-accent/75" size={13} weight="duotone" />
                <span>Move-in date</span>
              </dt>
              <dd className="mt-0.5 text-sm font-bold text-accent">{moveInLabel}</dd>
            </div>
          )}

          {candidate.preferredLocations?.length > 0 && (
            <div className={`rounded-xl border border-accent/10 bg-background/55 px-3.5 py-2.5 ${moveInLabel ? '' : 'sm:col-span-2'}`}>
              <dt className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-text-secondary">
                <Compass aria-hidden="true" className="text-accent/75" size={13} weight="duotone" />
                <span>Preferred area</span>
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {candidate.preferredLocations.map((location) => (
                  <span
                    className="rounded-full bg-surface/80 px-2.5 py-0.5 text-xs font-semibold text-accent"
                    key={location}
                  >
                    {capitalizeWords(location)}
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>

        {/* Lifestyle Preferences */}
        {lifestyleDetails.length > 0 && (
          <div className="space-y-2">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-text-secondary">
              Lifestyle
            </p>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {lifestyleDetails.map(({ icon: Icon, key, label, value }) => (
                <div
                  className="flex flex-col rounded-xl bg-surface/35 px-3 py-2 ring-1 ring-accent/8"
                  key={key}
                >
                  <dt className="flex items-center gap-1 text-[0.68rem] font-semibold text-text-secondary">
                    <Icon aria-hidden="true" className="text-accent/75" size={13} weight="duotone" />
                    <span>{label}</span>
                  </dt>
                  <dd className="mt-0.5 text-xs font-bold leading-snug text-accent">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <ScoreBreakdown compatibility={compatibility} />

        {requestError && (
          <ErrorMessage className="text-xs">
            {requestError}
          </ErrorMessage>
        )}
        {requestState === 'sent' && (
          <SuccessMessage className="text-xs">Connection request sent.</SuccessMessage>
        )}

        <Button
          className="mt-auto w-full gap-2"
          disabled={!canSendRequest || requestState !== 'idle'}
          onClick={handleSendRequest}
        >
          {requestState === 'sent' ? (
            <CheckCircle aria-hidden="true" size={17} weight="fill" />
          ) : (
            <PaperPlaneTilt aria-hidden="true" size={17} weight="duotone" />
          )}
          <span>{requestButtonText}</span>
        </Button>
      </div>
    </article>
  )
}
