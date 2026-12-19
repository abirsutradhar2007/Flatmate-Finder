import { Link } from 'react-router-dom'
import Button from './ui/Button.jsx'
import ErrorMessage from './ui/ErrorMessage.jsx'
import ProfileAvatar from './ui/ProfileAvatar.jsx'

function formatBudget(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
    : null
}

export default function MatchCard({ match, onRetry }) {
  const user = match.otherParticipant
  const budgetMin = formatBudget(user.budgetMin)
  const budgetMax = formatBudget(user.budgetMax)
  const conversationId = typeof match.conversationId === 'string'
    ? match.conversationId.trim()
    : ''

  return (
    <article className="grid gap-4 rounded-card border border-accent/15 bg-white p-5 shadow-panel sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <ProfileAvatar name={user.name} size="md" src={user.photoUrl} />
          <div className="min-w-0">
            <h2 className="break-words text-xl font-bold text-accent">
              {user.name || 'Flatmate profile'}
              {Number.isFinite(user.age) && (
                <span className="ml-2 whitespace-nowrap text-base font-semibold text-text-secondary">
                  {user.age}
                </span>
              )}
            </h2>
            {user.occupation && (
              <p className="mt-1 break-words text-sm text-text-secondary">{user.occupation}</p>
            )}
          </div>
        </div>
        <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success">
          Accepted
        </span>
      </header>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {user.city && (
          <div>
            <dt className="font-semibold text-text-secondary">City</dt>
            <dd className="mt-0.5 break-words text-text-primary">{user.city}</dd>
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
        {user.preferredLocations?.length > 0 && (
          <div className="sm:col-span-2">
            <dt className="font-semibold text-text-secondary">Preferred locations</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {user.preferredLocations.map((location) => (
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
      </dl>

      {conversationId ? (
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-cta px-5 py-2.5 text-sm font-semibold text-cta-ink hover:bg-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          to={`/chats/${encodeURIComponent(conversationId)}`}
        >
          Open chat
        </Link>
      ) : (
        <div className="space-y-3">
          <ErrorMessage>
            This accepted connection does not have a usable conversation ID yet.
          </ErrorMessage>
          <Button onClick={onRetry} variant="outline">Refresh match</Button>
        </div>
      )}
    </article>
  )
}
