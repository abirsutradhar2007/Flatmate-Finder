import { useEffect, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import MatchCard from '../components/MatchCard.jsx'
import { getAcceptedMatches } from '../services/matchService.js'

const PAGE_SIZE = 10

export default function MatchesPage() {
  const [page, setPage] = useState(1)
  const [reloadId, setReloadId] = useState(0)
  const [result, setResult] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getAcceptedMatches({
      page,
      limit: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((response) => {
        if (active) {
          setResult(response)
        }
      })
      .catch((requestError) => {
        if (active && requestError.code !== 'REQUEST_ABORTED') {
          setError(requestError)
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [page, reloadId])

  function refreshMatches() {
    setIsLoading(true)
    setResult(null)
    setError(null)
    setReloadId((current) => current + 1)
  }

  function changePage(nextPage) {
    setIsLoading(true)
    setResult(null)
    setError(null)
    setPage(nextPage)
  }

  const matches = result?.chats ?? []
  const pagination = result?.pagination

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
            Your connections
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">Matches</h1>
          <p className="max-w-2xl text-base leading-7 text-text-secondary">
            Your accepted connections and their backend-created conversations.
          </p>
        </div>
        <Button disabled={isLoading} onClick={refreshMatches} variant="outline">
          Refresh
        </Button>
      </header>

      {isLoading && <LoadingIndicator fullScreen={false} label="Loading accepted matches..." />}

      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error.message}</ErrorMessage>
          <Button onClick={refreshMatches} variant="outline">Try again</Button>
        </div>
      )}

      {!isLoading && !error && result && matches.length === 0 && (
        <div className="rounded-card border border-accent/10 bg-white/80 p-6 text-center shadow-panel sm:p-10">
          <h2 className="text-lg font-bold text-accent">No accepted matches yet</h2>
          <p className="mt-2 text-sm text-text-secondary">
            When a request is accepted, the conversation will appear here.
          </p>
        </div>
      )}

      {!isLoading && !error && matches.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-accent">Accepted connections</h2>
            <p className="text-sm text-text-secondary">
              {pagination.total} {pagination.total === 1 ? 'match' : 'matches'}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {matches.map((match) => (
              <MatchCard key={match.connectionId} match={match} onRetry={refreshMatches} />
            ))}
          </div>
          {pagination.totalPages > 1 && (
            <nav aria-label="Matches pagination" className="flex items-center justify-center gap-4">
              <Button
                disabled={pagination.page <= 1 || isLoading}
                onClick={() => changePage(Math.max(1, page - 1))}
                variant="outline"
              >
                Previous
              </Button>
              <span aria-live="polite" className="text-sm font-medium text-text-secondary">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                disabled={pagination.page >= pagination.totalPages || isLoading}
                onClick={() => changePage(Math.min(pagination.totalPages, page + 1))}
                variant="outline"
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
