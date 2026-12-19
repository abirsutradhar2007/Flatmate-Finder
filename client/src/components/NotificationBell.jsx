import {
  Bell,
  ChatCircleDots,
  Checks,
  Heart,
  PaperPlaneTilt,
} from '@phosphor-icons/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js'

const POLL_INTERVAL_MS = 25_000

const typeConfig = {
  connection_request: {
    icon: PaperPlaneTilt,
    tone: 'bg-primary text-accent',
    label: 'Request',
  },
  connection_accepted: {
    icon: Heart,
    tone: 'bg-success/12 text-success',
    label: 'Match',
  },
  chat_message: {
    icon: ChatCircleDots,
    tone: 'bg-surface text-accent',
    label: 'Message',
  },
}

function formatRelativeTime(isoString) {
  if (!isoString) {
    return ''
  }
  const timestamp = new Date(isoString).getTime()
  if (!Number.isFinite(timestamp)) {
    return ''
  }
  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000)
  if (diffSeconds < 45) return 'Just now'
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`
  return new Date(timestamp).toLocaleDateString()
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [isMarkingAll, setIsMarkingAll] = useState(false)
  const [error, setError] = useState('')
  const containerRef = useRef(null)

  const fetchNotifications = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) {
      setIsLoading(true)
    }
    try {
      const data = await getNotifications({ limit: 20 })
      setNotifications(data.notifications)
      setUnreadCount(data.unreadCount)
      setError('')
    } catch (requestError) {
      if (showSpinner) {
        setError(
          requestError.status === 404
            ? 'Restart your backend server to load the notifications route, then click Retry.'
            : requestError.message || 'Could not load notifications.',
        )
      }
    } finally {
      if (showSpinner) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    function syncNotifications() {
      getNotifications({ limit: 20, signal: controller.signal })
        .then((data) => {
          if (active) {
            setNotifications(data.notifications)
            setUnreadCount(data.unreadCount)
            setError('')
          }
        })
        .catch(() => {
          // Silent background poll failure; manual open shows retry UI.
        })
    }

    syncNotifications()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncNotifications()
      }
    }, POLL_INTERVAL_MS)
    const handleFocus = () => syncNotifications()
    window.addEventListener('focus', handleFocus)

    return () => {
      active = false
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }
    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  function handleToggle() {
    const nextOpen = !isOpen
    setIsOpen(nextOpen)
    if (nextOpen) {
      void fetchNotifications({ showSpinner: notifications.length === 0 })
    }
  }

  async function handleNotificationClick(item) {
    setIsOpen(false)
    if (!item.read) {
      setNotifications((current) => current.map((entry) => (
        entry.notificationId === item.notificationId
          ? { ...entry, read: true }
          : entry
      )))
      setUnreadCount((count) => Math.max(0, count - 1))
      try {
        const result = await markNotificationRead(item.notificationId)
        setUnreadCount(result.unreadCount)
      } catch {
        // Keep navigation responsive; next refresh reconciles state.
      }
    }
    if (typeof item.link === 'string' && item.link.startsWith('/')) {
      navigate(item.link)
    }
  }

  async function handleMarkAllRead() {
    if (isMarkingAll || unreadCount === 0) {
      return
    }
    setIsMarkingAll(true)
    try {
      await markAllNotificationsRead()
      setNotifications((current) => current.map((entry) => ({ ...entry, read: true })))
      setUnreadCount(0)
      setError('')
    } catch (requestError) {
      setError(requestError.message || 'Could not mark notifications as read.')
    } finally {
      setIsMarkingAll(false)
    }
  }

  const badgeText = unreadCount > 9 ? '9+' : String(unreadCount)

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        className={`relative grid size-11 place-items-center rounded-2xl border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          isOpen
            ? 'border-accent/30 bg-primary text-accent shadow-sm'
            : 'border-accent/12 bg-white/85 text-accent hover:border-accent/25 hover:bg-white hover:shadow-sm'
        }`}
        onClick={handleToggle}
        type="button"
      >
        <Bell aria-hidden="true" size={20} weight={unreadCount > 0 ? 'fill' : 'duotone'} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 grid min-w-[1.2rem] place-items-center rounded-full border-2 border-white bg-accent px-1 text-[0.65rem] font-extrabold leading-tight text-background shadow-sm"
          >
            {badgeText}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications panel"
          className="absolute right-0 mt-2.5 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-accent/15 bg-white/95 shadow-[var(--shadow-elevated)] backdrop-blur-md"
        >
          <header className="flex items-center justify-between gap-2 border-b border-accent/10 bg-background/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-accent">Notifications</h2>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-[0.68rem] font-bold text-accent">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-accent transition-colors hover:bg-primary/70 disabled:opacity-60"
                disabled={isMarkingAll}
                onClick={handleMarkAllRead}
                type="button"
              >
                <Checks aria-hidden="true" size={14} weight="bold" />
                <span>Mark all read</span>
              </button>
            )}
          </header>

          <div className="max-h-80 overflow-y-auto">
            {isLoading && (
              <p className="px-4 py-8 text-center text-sm text-text-secondary">
                Loading notifications...
              </p>
            )}

            {!isLoading && error && (
              <div className="space-y-2 px-4 py-6 text-center">
                <p className="text-xs font-medium text-error">{error}</p>
                <button
                  className="rounded-lg border border-accent/20 px-3 py-1.5 text-xs font-bold text-accent hover:bg-primary/60"
                  onClick={() => void fetchNotifications({ showSpinner: true })}
                  type="button"
                >
                  Retry
                </button>
              </div>
            )}

            {!isLoading && !error && notifications.length === 0 && (
              <div className="px-4 py-9 text-center">
                <span className="mx-auto grid size-10 place-items-center rounded-xl bg-background text-accent/60">
                  <Bell aria-hidden="true" size={20} weight="duotone" />
                </span>
                <p className="mt-2.5 text-sm font-semibold text-accent">All caught up</p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  New requests, matches, and messages will appear here.
                </p>
              </div>
            )}

            {!isLoading && !error && notifications.length > 0 && (
              <ul className="divide-y divide-accent/8">
                {notifications.map((item) => {
                  const config = typeConfig[item.type] ?? typeConfig.connection_request
                  const Icon = config.icon
                  return (
                    <li key={item.notificationId}>
                      <button
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-background/70 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-accent ${
                          item.read ? 'bg-white' : 'bg-primary/25'
                        }`}
                        onClick={() => void handleNotificationClick(item)}
                        type="button"
                      >
                        <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${config.tone}`}>
                          <Icon aria-hidden="true" size={17} weight="duotone" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs leading-5 text-accent ${item.read ? 'font-medium' : 'font-bold'}`}>
                            {item.message}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[0.68rem] font-medium text-text-secondary">
                            <span>{config.label}</span>
                            {formatRelativeTime(item.createdAt) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatRelativeTime(item.createdAt)}</span>
                              </>
                            )}
                          </div>
                        </div>
                        {!item.read && (
                          <span
                            aria-label="Unread"
                            className="mt-2 size-2 shrink-0 rounded-full bg-cta"
                          />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
