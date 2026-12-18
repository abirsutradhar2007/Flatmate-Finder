import { useEffect, useRef, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import ConnectionRequestCard from '../components/ConnectionRequestCard.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import SuccessMessage from '../components/ui/SuccessMessage.jsx'
import {
  acceptConnectionRequest,
  cancelConnectionRequest,
  getConnectionRequests,
  rejectConnectionRequest,
} from '../services/connectionService.js'

const PAGE_SIZE = 10

const actions = {
  accept: acceptConnectionRequest,
  reject: rejectConnectionRequest,
  cancel: cancelConnectionRequest,
}

const actionMessages = {
  accepted: 'Request accepted. The match is now available.',
  rejected: 'Request rejected.',
  cancelled: 'Request cancelled.',
}

export default function RequestsPage() {
  const [direction, setDirection] = useState('incoming')
  const [page, setPage] = useState(1)
  const [reloadId, setReloadId] = useState(0)
  const [result, setResult] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [actionId, setActionId] = useState(null)
  const [actionName, setActionName] = useState(null)
  const actionLock = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getConnectionRequests(direction, {
      page,
      limit: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((response) => {
        if (active) {
          setResult(response)
        }
      })
      .catch((error) => {
        if (active && error.code !== 'REQUEST_ABORTED') {
          setLoadError(error)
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
  }, [direction, page, reloadId])

  function changeDirection(nextDirection) {
    if (direction === nextDirection || actionLock.current) {
      return
    }
    setIsLoading(true)
    setDirection(nextDirection)
    setPage(1)
    setResult(null)
    setLoadError(null)
    setActionError('')
    setSuccess('')
  }

  function refreshRequests() {
    setIsLoading(true)
    setResult(null)
    setLoadError(null)
    setActionError('')
    setSuccess('')
    setReloadId((current) => current + 1)
  }

  async function handleAction(request, actionName) {
    if (actionLock.current || request.status !== 'pending') {
      return
    }

    actionLock.current = true
    setActionId(request.connectionId)
    setActionName(actionName)
    setActionError('')
    setSuccess('')
    try {
      const updatedConnection = await actions[actionName](request.connectionId)
      setResult((current) => ({
        ...current,
        requests: current.requests.map((currentRequest) => (
          currentRequest.connectionId === updatedConnection.connectionId
            ? {
              ...currentRequest,
              status: updatedConnection.status,
              ...(updatedConnection.conversationId
                ? { conversationId: updatedConnection.conversationId }
                : {}),
            }
            : currentRequest
        )),
      }))
      setSuccess(actionMessages[updatedConnection.status])
    } catch (error) {
      setActionError(error.message || 'The request could not be updated. Please try again.')
    } finally {
      actionLock.current = false
      setActionId(null)
      setActionName(null)
    }
  }

  function changePage(nextPage) {
    setIsLoading(true)
    setResult(null)
    setLoadError(null)
    setPage(nextPage)
  }

  const requests = result?.requests ?? []
  const pagination = result?.pagination

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
            Stay in the loop
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">
            Connection requests
          </h1>
          <p className="max-w-2xl text-base leading-7 text-text-secondary">
            Review incoming requests and manage the requests you have sent.
          </p>
        </div>
        <Button disabled={isLoading || Boolean(actionId)} onClick={refreshRequests} variant="outline">
          Refresh
        </Button>
      </header>

      <div aria-label="Request type" className="flex flex-wrap gap-2" role="tablist">
        {[
          ['incoming', 'Incoming requests'],
          ['outgoing', 'Sent requests'],
        ].map(([value, label]) => (
          <button
            aria-selected={direction === value}
            className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              direction === value
                ? 'bg-primary text-accent'
                : 'border border-input-border bg-white text-text-secondary hover:bg-surface'
            }`}
            disabled={Boolean(actionId)}
            key={value}
            onClick={() => changeDirection(value)}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
      {success && <SuccessMessage>{success}</SuccessMessage>}
      {isLoading && (
        <LoadingIndicator fullScreen={false} label="Loading connection requests..." />
      )}
      {loadError && (
        <div className="space-y-3">
          <ErrorMessage>{loadError.message}</ErrorMessage>
          <Button onClick={refreshRequests} variant="outline">Try again</Button>
        </div>
      )}

      {!isLoading && !loadError && result && requests.length === 0 && (
        <div className="rounded-card border border-accent/10 bg-white/80 p-6 text-center shadow-panel sm:p-10">
          <h2 className="text-lg font-bold text-accent">
            {direction === 'incoming' ? 'No incoming requests' : 'No sent requests'}
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            {direction === 'incoming'
              ? 'New requests from other flatmates will appear here.'
              : 'Requests you send will appear here while they are pending.'}
          </p>
        </div>
      )}

      {!isLoading && !loadError && requests.length > 0 && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {requests.map((request) => (
              <ConnectionRequestCard
                actionInProgress={Boolean(actionId)}
                currentAction={actionId === request.connectionId ? actionName : null}
                direction={direction}
                key={request.connectionId}
                onAction={handleAction}
                request={request}
              />
            ))}
          </div>
          {pagination?.totalPages > 1 && (
            <nav aria-label="Connection request pagination" className="flex items-center justify-center gap-4">
              <Button
                disabled={pagination.page <= 1 || Boolean(actionId)}
                onClick={() => changePage(Math.max(1, page - 1))}
                variant="outline"
              >
                Previous
              </Button>
              <span aria-live="polite" className="text-sm font-medium text-text-secondary">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                disabled={pagination.page >= pagination.totalPages || Boolean(actionId)}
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
