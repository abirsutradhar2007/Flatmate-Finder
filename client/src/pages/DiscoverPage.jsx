import { useEffect, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import TextInput from '../components/ui/TextInput.jsx'
import CandidateCard from '../components/CandidateCard.jsx'
import { discoverUsers } from '../services/discoveryService.js'

const PAGE_SIZE = 10

export default function DiscoverPage() {
  const [cityInput, setCityInput] = useState('')
  const [minScoreInput, setMinScoreInput] = useState('')
  const [filters, setFilters] = useState({ city: '', minScore: '' })
  const [filterError, setFilterError] = useState('')
  const [page, setPage] = useState(1)
  const [reloadId, setReloadId] = useState(0)
  const [result, setResult] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    discoverUsers({
      page,
      limit: PAGE_SIZE,
      city: filters.city || undefined,
      minScore: filters.minScore === '' ? undefined : Number(filters.minScore),
    }, { signal: controller.signal })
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
  }, [page, filters, reloadId])

  function applyFilters(event) {
    event.preventDefault()
    const minimumScore = minScoreInput.trim()
    if (minimumScore !== '') {
      const score = Number(minimumScore)
      if (!Number.isFinite(score) || score < 0 || score > 100) {
        setFilterError('Minimum score must be between 0 and 100.')
        return
      }
    }

    setFilterError('')
    setIsLoading(true)
    setError(null)
    setResult(null)
    setPage(1)
    setFilters({
      city: cityInput.trim(),
      minScore: minimumScore,
    })
  }

  function clearFilters() {
    setIsLoading(true)
    setError(null)
    setResult(null)
    setCityInput('')
    setMinScoreInput('')
    setFilterError('')
    setPage(1)
    setFilters({ city: '', minScore: '' })
  }

  function changePage(nextPage) {
    setIsLoading(true)
    setError(null)
    setResult(null)
    setPage(nextPage)
  }

  function retryDiscovery() {
    setIsLoading(true)
    setError(null)
    setResult(null)
    setReloadId((current) => current + 1)
  }

  const pagination = result?.pagination
  const users = result?.users ?? []

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
          Find your people
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">
          Discover flatmates
        </h1>
        <p className="max-w-2xl text-base leading-7 text-text-secondary">
          Explore active profiles ranked by the compatibility score calculated by Flatmate Finder.
        </p>
      </header>

      <form
        className="grid gap-4 rounded-card border border-accent/10 bg-surface p-4 sm:grid-cols-2 sm:items-end sm:p-5"
        noValidate
        onSubmit={applyFilters}
      >
        <TextInput
          autoComplete="address-level2"
          label="City"
          onChange={(event) => setCityInput(event.target.value)}
          placeholder="Filter by city"
          value={cityInput}
        />
        <TextInput
          label="Minimum compatibility score"
          max="100"
          min="0"
          onChange={(event) => setMinScoreInput(event.target.value)}
          placeholder="0–100"
          step="any"
          type="number"
          value={minScoreInput}
        />
        {filterError && (
          <p className="text-sm font-medium text-error sm:col-span-2" role="alert">
            {filterError}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row">
          <Button className="w-full sm:w-auto" type="submit">Apply filters</Button>
          <Button className="w-full sm:w-auto" onClick={clearFilters} type="button" variant="outline">
            Clear filters
          </Button>
        </div>
      </form>

      {isLoading && <LoadingIndicator fullScreen={false} label="Finding compatible flatmates..." />}

      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error.message}</ErrorMessage>
          <Button onClick={retryDiscovery} variant="outline">
            Retry discovery
          </Button>
        </div>
      )}

      {!isLoading && !error && result && users.length === 0 && (
        <div className="rounded-card border border-accent/10 bg-white/80 p-6 text-center shadow-panel sm:p-10">
          <h2 className="text-lg font-bold text-accent">No flatmates found</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Try changing or clearing your filters to see more profiles.
          </p>
          {(filters.city || filters.minScore !== '') && (
            <Button className="mt-5" onClick={clearFilters} variant="secondary">
              Clear filters
            </Button>
          )}
        </div>
      )}

      {!error && users.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-accent">Suggested flatmates</h2>
            <p className="text-sm text-text-secondary">
              {pagination.total} {pagination.total === 1 ? 'profile' : 'profiles'}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {users.map((candidate) => (
              <CandidateCard candidate={candidate} key={candidate.userId} />
            ))}
          </div>
          {pagination.totalPages > 1 && (
            <nav aria-label="Discovery pagination" className="flex items-center justify-center gap-4">
              <Button
                disabled={page <= 1 || isLoading}
                onClick={() => changePage(Math.max(1, page - 1))}
                variant="outline"
              >
                Previous
              </Button>
              <span aria-live="polite" className="text-sm font-medium text-text-secondary">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                disabled={page >= pagination.totalPages || isLoading}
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
