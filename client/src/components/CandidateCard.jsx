import { useRef, useState } from 'react'
import { sendConnectionRequest } from '../services/connectionService.js'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'
import SuccessMessage from './ui/SuccessMessage.jsx'

const foodLabels = {
  vegetarian: 'Vegetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
  no_preference: 'No preference',
}

const smokingLabels = {
  yes: 'Smokes',
  no: 'Does not smoke',
  comfortable_with_smokers: 'Comfortable with smokers',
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
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString()
}

function ScoreBreakdown({ compatibility }) {
  const entries = [
    ['Budget', compatibility?.budgetScore],
    ['Location', compatibility?.locationScore],
    ['Lifestyle', compatibility?.lifestyleScore],
  ].filter(([, score]) => Number.isFinite(score))

  if (entries.length === 0) {
    return null
  }

  return (
    <dl className="grid grid-cols-3 gap-2 rounded-xl bg-background p-3">
      {entries.map(([label, score]) => (
        <div className="min-w-0" key={label}>
          <dt className="truncate text-xs font-medium text-text-secondary">{label}</dt>
          <dd className="mt-1 text-sm font-bold text-accent">{score}%</dd>
        </div>
      ))}
    </dl>
  )
}

export default function CandidateCard({ candidate }) {
  const [requestState, setRequestState] = useState('idle')
  const [requestError, setRequestError] = useState('')
  const requestLock = useRef(false)
  const compatibility = candidate.compatibility
  const score = compatibility?.totalScore
  const budgetMin = formatBudget(candidate.budgetMin)
  const budgetMax = formatBudget(candidate.budgetMax)
  const canSendRequest = typeof candidate.userId === 'string' && candidate.userId.length > 0

  const optionalDetails = [
    candidate.foodPreference && ['Food preference', foodLabels[candidate.foodPreference] ?? candidate.foodPreference],
    candidate.smoking && ['Smoking', smokingLabels[candidate.smoking] ?? candidate.smoking],
    candidate.cleanliness && ['Cleanliness', cleanlinessLabels[candidate.cleanliness] ?? candidate.cleanliness],
    candidate.moveInDate && ['Move-in date', formatDate(candidate.moveInDate)],
  ].filter((entry) => entry && entry[1])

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
    <article className="grid h-full gap-5 rounded-card border border-accent/15 bg-white p-5 shadow-panel sm:p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold text-accent">
            {candidate.name || 'Flatmate profile'}
            {Number.isFinite(candidate.age) && (
              <span className="ml-2 whitespace-nowrap text-base font-semibold text-text-secondary">
                {candidate.age}
              </span>
            )}
          </h2>
          {candidate.occupation && (
            <p className="mt-1 break-words text-sm text-text-secondary">{candidate.occupation}</p>
          )}
        </div>
        <div className="shrink-0 rounded-xl bg-primary px-3 py-2 text-right text-accent">
          {Number.isFinite(score) ? (
            <>
              <p className="text-xl font-extrabold leading-tight">{score}%</p>
              <p className="text-[0.68rem] font-semibold">Compatibility</p>
            </>
          ) : (
            <p className="max-w-24 text-xs font-semibold">Score unavailable</p>
          )}
        </div>
      </header>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {candidate.city && (
          <div>
            <dt className="font-semibold text-text-secondary">City</dt>
            <dd className="mt-0.5 break-words text-text-primary">{candidate.city}</dd>
          </div>
        )}
        {candidate.preferredLocations?.length > 0 && (
          <div className="sm:col-span-2">
            <dt className="font-semibold text-text-secondary">Preferred locations</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {candidate.preferredLocations.map((location) => (
                <span
                  className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-accent"
                  key={location}
                >
                  {location}
                </span>
              ))}
            </dd>
          </div>
        )}
        <div>
          <dt className="font-semibold text-text-secondary">Monthly budget</dt>
          <dd className="mt-0.5 text-text-primary">
            {budgetMin !== null && budgetMax !== null
              ? `${budgetMin} – ${budgetMax} / month`
              : 'Not listed'}
          </dd>
        </div>
        {optionalDetails.map(([label, value]) => (
          <div key={label}>
            <dt className="font-semibold text-text-secondary">{label}</dt>
            <dd className="mt-0.5 break-words text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>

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
        className="mt-auto w-full"
        disabled={!canSendRequest || requestState !== 'idle'}
        onClick={handleSendRequest}
      >
        {requestButtonText}
      </Button>
    </article>
  )
}
