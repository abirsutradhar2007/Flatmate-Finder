import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import ProfileAvatar from '../components/ui/ProfileAvatar.jsx'
import { getChats } from '../services/chatService.js'

const PAGE_SIZE = 10

function formatTimestamp(value) {
  if (!value) {
    return null
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString()
}

export default function ChatListPage() {
  const [page, setPage] = useState(1)
  const [reloadId, setReloadId] = useState(0)
  const [result, setResult] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getChats({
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

  function refreshChats() {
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

  const chats = result?.chats ?? []
  const pagination = result?.pagination

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
            Keep in touch
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">Chats</h1>
          <p className="max-w-2xl text-base leading-7 text-text-secondary">
            Conversations from your accepted connections.
          </p>
        </div>
        <Button disabled={isLoading} onClick={refreshChats} variant="outline">
          Refresh
        </Button>
      </header>

      {isLoading && <LoadingIndicator fullScreen={false} label="Loading your conversations..." />}

      {error && (
        <div className="space-y-3">
          <ErrorMessage>{error.message}</ErrorMessage>
          <Button onClick={refreshChats} variant="outline">Try again</Button>
        </div>
      )}

      {!isLoading && !error && result && chats.length === 0 && (
        <div className="rounded-card border border-accent/10 bg-white/80 p-6 text-center shadow-panel backdrop-blur-md sm:p-10">
          <h2 className="text-lg font-bold text-accent">No conversations yet</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Once a connection request is accepted, your conversation will appear here.
          </p>
        </div>
      )}

      {!isLoading && !error && chats.length > 0 && (
        <>
          <div className="grid gap-3">
            {chats.map((chat) => {
              const lastMessageTime = formatTimestamp(chat.lastMessageAt)
              return (
                <article
                  className="grid gap-4 rounded-card border border-accent/15 bg-white p-4 shadow-panel sm:grid-cols-[1fr_auto] sm:items-center sm:p-5"
                  key={chat.conversationId}
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <ProfileAvatar
                      name={chat.otherParticipant.name}
                      size="md"
                      src={chat.otherParticipant.photoUrl}
                    />
                    <div className="min-w-0">
                      <h2 className="break-words text-lg font-bold text-accent">
                        {chat.otherParticipant.name}
                      </h2>
                      <p className="mt-1 break-all text-xs text-text-secondary">
                        Conversation reference: {chat.conversationId}
                      </p>
                      <p className="mt-2 break-words text-sm text-text-primary">
                        {typeof chat.lastMessage === 'string' && chat.lastMessage.trim()
                          ? chat.lastMessage
                          : 'Open conversation'}
                      </p>
                      {lastMessageTime && (
                        <p className="mt-1 text-xs text-text-secondary">{lastMessageTime}</p>
                      )}
                    </div>
                  </div>
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-cta px-5 py-2.5 text-sm font-semibold text-cta-ink hover:bg-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    to={`/chats/${encodeURIComponent(chat.conversationId)}`}
                  >
                    Open chat
                  </Link>
                </article>
              )
            })}
          </div>
          {pagination.totalPages > 1 && (
            <nav aria-label="Chat pagination" className="flex items-center justify-center gap-4">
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
