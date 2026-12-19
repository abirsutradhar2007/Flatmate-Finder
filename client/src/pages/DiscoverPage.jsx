import {
  Compass,
  FadersHorizontal,
  Sparkle,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import CandidateCard from '../components/CandidateCard.jsx'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import TextInput from '../components/ui/TextInput.jsx'
import { useAuth } from '../contexts/authContext.js'
import { discoverUsers } from '../services/discoveryService.js'

const PAGE_SIZE = 10

const SCORE_PRESETS = [
  { label: 'All matches', value: '' },
  { label: '60%+', value: '60' },
  { label: '80%+', value: '80' },
  { label: '90%+', value: '90' },
]

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function DiscoverPage() {
  const { profile } = useAuth()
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

  function applyScorePreset(value) {
    if (filters.minScore === value && minScoreInput === value && !filterError) {
      return
    }
    setFilterError('')
    setMinScoreInput(value)
    setIsLoading(true)
    setError(null)
    setResult(null)
    setPage(1)
    setFilters((current) => ({
      city: cityInput.trim() || current.city,
      minScore: value,
    }))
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
  const firstName = profile?.name?.trim()?.split(/\s+/)[0] || 'there'
  const hasActiveFilters = Boolean(filters.city || filters.minScore !== '')

  return (
    <section className="space-y-6">
      {/* Clean Welcome Banner */}
      <header className="animate-fade-up relative overflow-hidden rounded-[1.75rem] border border-accent/12 bg-gradient-to-br from-white/95 via-[#fbf9e8] to-surface/55 p-6 shadow-[var(--shadow-panel)] sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-primary/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 size-56 rounded-full bg-cta/20 blur-3xl"
        />

        <div className="relative max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/15 bg-white/80 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.12em] text-accent shadow-sm">
            <Sparkle aria-hidden="true" className="text-cta-ink" size={13} weight="fill" />
            <span>{getGreeting()}, {firstName}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold leading-[1.12] tracking-tight text-accent sm:text-4xl lg:text-[2.6rem]">
            Find a flatmate who matches your rhythm.
          </h1>
          <p className="text-sm leading-6 text-text-secondary sm:text-base">
            Browse active people ranked by compatibility across budget, preferred neighborhoods, and everyday habits.
          </p>
        </div>
      </header>

      {/* Modern Filter Bar */}
      <form
        className="grid gap-4 rounded-[1.5rem] border border-accent/12 bg-white/85 p-4 shadow-[var(--shadow-panel)] backdrop-blur-sm sm:p-5"
        noValidate
        onSubmit={applyFilters}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-accent">
            <span className="grid size-8 place-items-center rounded-lg bg-surface/70 text-accent">
              <FadersHorizontal aria-hidden="true" size={17} weight="duotone" />
            </span>
            <span>Refine your search</span>
          </div>

          <div aria-label="Quick compatibility score filters" className="flex flex-wrap gap-1.5">
            {SCORE_PRESETS.map((preset) => {
              const isSelected = filters.minScore === preset.value
              return (
                <button
                  aria-pressed={isSelected}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    isSelected
                      ? 'bg-accent text-background shadow-sm'
                      : 'bg-background text-text-secondary hover:bg-primary hover:text-accent'
                  }`}
                  key={preset.label}
                  onClick={() => applyScorePreset(preset.value)}
                  type="button"
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <TextInput
            autoComplete="address-level2"
            label="City"
            onChange={(event) => setCityInput(event.target.value)}
            placeholder="e.g. kolkata, bengaluru"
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
          <div className="flex gap-2">
            <Button className="flex-1 sm:flex-none" type="submit">Apply</Button>
            {hasActiveFilters && (
              <Button
                className="flex-1 sm:flex-none"
                onClick={clearFilters}
                type="button"
                variant="outline"
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {filterError && (
          <p className="text-sm font-medium text-error" role="alert">
            {filterError}
          </p>
        )}
      </form>

      {/* Results Area */}
      <div className="space-y-5" id="discover-results">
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
          <div className="rounded-[1.5rem] border border-accent/12 bg-white/85 p-8 text-center shadow-[var(--shadow-panel)] sm:p-12">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/70 text-accent">
              <Compass aria-hidden="true" size={28} weight="duotone" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold text-accent">
              No flatmates match right now
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-text-secondary">
              Try widening your city or lowering the minimum compatibility score to discover more profiles.
            </p>
            {hasActiveFilters && (
              <Button className="mt-5" onClick={clearFilters} variant="secondary">
                Clear filters
              </Button>
            )}
          </div>
        )}

        {!error && users.length > 0 && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-text-secondary">
                  Ranked for you
                </p>
                <h2 className="font-display text-2xl font-semibold text-accent sm:text-3xl">
                  Suggested flatmates
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/80 px-3.5 py-1.5 text-xs font-bold text-accent">
                <Sparkle aria-hidden="true" size={13} weight="fill" />
                {pagination.total} {pagination.total === 1 ? 'profile' : 'profiles'}
              </span>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {users.map((candidate) => (
                <CandidateCard candidate={candidate} key={candidate.userId} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <nav aria-label="Discovery pagination" className="flex items-center justify-center gap-4 pt-2">
                <Button
                  disabled={page <= 1 || isLoading}
                  onClick={() => changePage(Math.max(1, page - 1))}
                  variant="outline"
                >
                  Previous
                </Button>
                <span aria-live="polite" className="text-sm font-semibold text-text-secondary">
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
      </div>
    </section>
  )
}
