import { Link } from 'react-router-dom'
import Button from './ui/Button.jsx'
import ProfileAvatar from './ui/ProfileAvatar.jsx'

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

function statusLabel(status) {
  return {
    pending: 'Pending',
    accepted: 'Accepted',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  }[status] ?? status
}

export default function ConnectionRequestCard({
  request,
  direction,
  actionInProgress,
  currentAction,
  onAction,
}) {
  const { user } = request
  const budgetMin = formatBudget(user.budgetMin)
  const budgetMax = formatBudget(user.budgetMax)
  const isPending = request.status === 'pending'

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
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${
          request.status === 'accepted'
            ? 'bg-success/10 text-success'
            : request.status === 'pending'
              ? 'bg-primary text-accent'
              : 'bg-surface text-text-secondary'
        }`}>
          {statusLabel(request.status)}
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
        {request.createdAt && (
          <div>
            <dt className="font-semibold text-text-secondary">Requested</dt>
            <dd className="mt-0.5 text-text-primary">{formatDate(request.createdAt) ?? 'Recently'}</dd>
          </div>
        )}
      </dl>

      {direction === 'incoming' && request.status === 'accepted' && request.conversationId && (
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-cta px-5 py-2.5 text-sm font-semibold text-cta-ink hover:bg-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          to={`/chats/${encodeURIComponent(request.conversationId)}`}
        >
          Open chat
        </Link>
      )}

      {direction === 'incoming' && request.status === 'accepted' && !request.conversationId && (
        <p className="rounded-xl border border-error/30 bg-white px-4 py-3 text-sm font-medium text-error" role="alert">
          The request was accepted, but no conversation ID was returned. Refresh Matches to check again.
        </p>
      )}

      {isPending && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {direction === 'incoming' ? (
            <>
              <Button
                className="w-full sm:w-auto"
                disabled={actionInProgress}
                onClick={() => onAction(request, 'accept')}
              >
                {currentAction === 'accept' ? 'Accepting...' : 'Accept'}
              </Button>
              <Button
                className="w-full sm:w-auto"
                disabled={actionInProgress}
                onClick={() => onAction(request, 'reject')}
                variant="danger"
              >
                {currentAction === 'reject' ? 'Rejecting...' : 'Reject'}
              </Button>
            </>
          ) : (
            <Button
              className="w-full sm:w-auto"
              disabled={actionInProgress}
              onClick={() => onAction(request, 'cancel')}
              variant="outline"
            >
              {currentAction === 'cancel' ? 'Cancelling...' : 'Cancel request'}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}
