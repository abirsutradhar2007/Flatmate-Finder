import {
  ArrowRight,
  Bell,
  BellRinging,
  BellSlash,
  ChatCircleDots,
  Checks,
  DeviceMobile,
  Heart,
  PaperPlaneTilt,
  X,
} from '@phosphor-icons/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js'
import {
  disablePushNotifications,
  enablePushNotifications,
  getCurrentPushState,
  registerNotificationServiceWorker,
  showSystemNotification,
  syncExistingPushSubscription,
} from '../utils/pushNotifications.js'

const POLL_INTERVAL_MS = 10_000
const TOAST_DURATION_MS = 7_500
const SEEN_IDS_KEY = 'ff_seen_notification_ids'

const typeConfig = {
  connection_request: {
    icon: PaperPlaneTilt,
    tone: 'bg-primary text-accent',
    label: 'Request',
    title: (actorName) => `${actorName || 'Someone'} sent a request`,
  },
  connection_accepted: {
    icon: Heart,
    tone: 'bg-success/12 text-success',
    label: 'Match',
    title: (actorName) => `${actorName || 'Your match'} accepted your request`,
  },
  chat_message: {
    icon: ChatCircleDots,
    tone: 'bg-surface text-accent',
    label: 'Message',
    title: (actorName) => actorName || 'New message',
  },
}

function loadSeenIds() {
  try {
    const raw = sessionStorage.getItem(SEEN_IDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

function persistSeenIds(seenSet) {
  try {
    const values = [...seenSet].slice(-100)
    sessionStorage.setItem(SEEN_IDS_KEY, JSON.stringify(values))
  } catch {
    // Ignore storage quota errors.
  }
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

function computePanelStyle(buttonEl) {
  if (typeof window === 'undefined' || !buttonEl) {
    return { top: '4.5rem', left: '12px', right: '12px' }
  }
  const rect = buttonEl.getBoundingClientRect()
  const top = Math.max(12, Math.round(rect.bottom + 10))
  const isMobile = window.innerWidth < 640

  if (isMobile) {
    return {
      top: `${top}px`,
      left: '12px',
      right: '12px',
      maxHeight: `calc(100dvh - ${top + 88}px)`,
    }
  }

  const right = Math.max(12, Math.round(window.innerWidth - rect.right))
  return {
    top: `${top}px`,
    right: `${right}px`,
    width: 'min(23rem, calc(100vw - 24px))',
    maxHeight: `calc(100dvh - ${top + 24}px)`,
  }
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [panelStyle, setPanelStyle] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [isMarkingAll, setIsMarkingAll] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [pushState, setPushState] = useState({
    supported: false,
    permission: 'default',
    subscribed: false,
  })
  const [pushBusy, setPushBusy] = useState(false)
  const [pushFeedback, setPushFeedback] = useState('')

  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const hasLoadedOnceRef = useRef(false)
  const seenIdsRef = useRef(null)
  const toastTimerRef = useRef(null)
  const pushSubscribedRef = useRef(false)

  if (seenIdsRef.current === null) {
    seenIdsRef.current = loadSeenIds()
  }

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    setToast(null)
  }, [])

  const showToastForNotification = useCallback((item) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setToast(item)
    try {
      navigator.vibrate?.([140, 60, 140])
    } catch {
      // Ignore if vibration is blocked.
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, TOAST_DURATION_MS)
  }, [])

  const processIncomingNotifications = useCallback((incoming, nextUnreadCount) => {
    const unreadItems = incoming.filter((item) => !item.read)
    setNotifications(unreadItems)
    setUnreadCount(Math.max(0, Number.isInteger(nextUnreadCount) ? nextUnreadCount : unreadItems.length))

    const seenSet = seenIdsRef.current
    const brandNewItems = unreadItems.filter((item) => !seenSet.has(item.notificationId))

    if (brandNewItems.length > 0) {
      for (const item of brandNewItems) {
        seenSet.add(item.notificationId)
      }
      persistSeenIds(seenSet)

      if (hasLoadedOnceRef.current) {
        const newest = brandNewItems[0]
        showToastForNotification(newest)

        // If user enabled browser notifications without active background push,
        // or when tab is hidden, surface a WhatsApp-style OS popup banner.
        if (document.hidden || !pushSubscribedRef.current) {
          const config = typeConfig[newest.type] ?? typeConfig.connection_request
          void showSystemNotification({
            title: config.title(newest.actorName),
            body: newest.message,
            url: newest.link,
            notificationId: newest.notificationId,
            type: newest.type,
          })
        }
      }
    }

    hasLoadedOnceRef.current = true
  }, [showToastForNotification])

  const fetchNotifications = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) {
      setIsLoading(true)
    }
    try {
      const data = await getNotifications({ limit: 20 })
      processIncomingNotifications(data.notifications, data.unreadCount)
      setError('')
    } catch (requestError) {
      if (showSpinner) {
        setError(
          requestError.status === 404
            ? 'Restart your backend server to load the latest notifications route, then tap Retry.'
            : requestError.message || 'Could not load notifications.',
        )
      }
    } finally {
      if (showSpinner) {
        setIsLoading(false)
      }
    }
  }, [processIncomingNotifications])

  // Register SW and check push subscription state on mount.
  useEffect(() => {
    let active = true
    void registerNotificationServiceWorker().then(async () => {
      const state = await getCurrentPushState()
      if (!active) {
        return
      }
      setPushState(state)
      pushSubscribedRef.current = state.subscribed
      if (state.subscribed) {
        void syncExistingPushSubscription()
      }
    })

    function handleSwMessage(event) {
      if (event.data?.type !== 'FF_NOTIFICATION_CLICK') {
        return
      }
      const { notificationId, url } = event.data
      if (notificationId) {
        setNotifications((current) => current.filter((entry) => entry.notificationId !== notificationId))
        setUnreadCount((count) => Math.max(0, count - 1))
        void markNotificationRead(notificationId).catch(() => {})
      }
      if (typeof url === 'string' && url.startsWith('/')) {
        navigate(url)
      }
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage)
    }
    return () => {
      active = false
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage)
      }
    }
  }, [navigate])

  // Poll for new unread notifications.
  useEffect(() => {
    const controller = new AbortController()
    let active = true

    function syncNotifications() {
      getNotifications({ limit: 20, signal: controller.signal })
        .then((data) => {
          if (active) {
            processIncomingNotifications(data.notifications, data.unreadCount)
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
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNotifications()
      }
    }
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      active = false
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [processIncomingNotifications])

  // Keep toast timer clean on unmount.
  useEffect(() => () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Position panel responsively on resize/scroll and close on outside tap or Escape.
  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    function updatePosition() {
      setPanelStyle(computePanelStyle(buttonRef.current))
    }

    function handlePointerDown(event) {
      const target = event.target
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return
      }
      setIsOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  function handleToggle() {
    const nextOpen = !isOpen
    if (nextOpen) {
      setPanelStyle(computePanelStyle(buttonRef.current))
      setPushFeedback('')
      void fetchNotifications({ showSpinner: notifications.length === 0 })
    }
    setIsOpen(nextOpen)
  }

  async function handleNotificationClick(item) {
    setIsOpen(false)
    dismissToast()

    // Immediately remove the read notification from the bell icon list.
    setNotifications((current) => current.filter(
      (entry) => entry.notificationId !== item.notificationId,
    ))
    setUnreadCount((count) => Math.max(0, count - 1))

    try {
      const result = await markNotificationRead(item.notificationId)
      if (Number.isInteger(result?.unreadCount)) {
        setUnreadCount(result.unreadCount)
      }
    } catch {
      // Keep navigation smooth; next poll reconciles state.
    }

    if (typeof item.link === 'string' && item.link.startsWith('/')) {
      navigate(item.link)
    }
  }

  async function handleMarkAllRead() {
    if (isMarkingAll || notifications.length === 0) {
      return
    }
    setIsMarkingAll(true)
    const previousItems = notifications
    const previousCount = unreadCount
    setNotifications([])
    setUnreadCount(0)
    dismissToast()

    try {
      await markAllNotificationsRead()
      setError('')
    } catch (requestError) {
      setNotifications(previousItems)
      setUnreadCount(previousCount)
      setError(requestError.message || 'Could not clear notifications.')
    } finally {
      setIsMarkingAll(false)
    }
  }

  async function handleTogglePhoneAlerts() {
    if (pushBusy) {
      return
    }
    setPushBusy(true)
    setPushFeedback('')
    try {
      if (pushState.subscribed) {
        const next = await disablePushNotifications()
        setPushState(next)
        pushSubscribedRef.current = false
        setPushFeedback('Phone alerts turned off.')
      } else {
        const next = await enablePushNotifications()
        setPushState(next)
        pushSubscribedRef.current = true
        setPushFeedback('Phone alerts are on! You will get popups like WhatsApp.')
      }
    } catch (pushError) {
      const next = await getCurrentPushState()
      setPushState(next)
      pushSubscribedRef.current = next.subscribed
      setPushFeedback(pushError.message || 'Could not update phone alerts.')
    } finally {
      setPushBusy(false)
    }
  }

  const badgeText = unreadCount > 9 ? '9+' : String(unreadCount)
  const toastConfig = toast ? (typeConfig[toast.type] ?? typeConfig.connection_request) : null
  const ToastIcon = toastConfig?.icon

  return (
    <>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        className={`relative grid size-11 shrink-0 place-items-center rounded-2xl border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          isOpen
            ? 'border-accent/30 bg-primary text-accent shadow-sm'
            : 'border-accent/12 bg-white/85 text-accent hover:border-accent/25 hover:bg-white hover:shadow-sm'
        }`}
        onClick={handleToggle}
        ref={buttonRef}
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

      {/* Dropdown rendered via portal so Android/mobile viewport is NEVER clipped */}
      {isOpen && panelStyle && typeof document !== 'undefined' && createPortal(
        <section
          aria-label="Notifications panel"
          className="fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-accent/15 bg-white/98 shadow-[var(--shadow-elevated)] backdrop-blur-md"
          ref={panelRef}
          style={panelStyle}
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-accent/10 bg-background/80 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="text-sm font-bold text-accent">Notifications</h2>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-[0.68rem] font-bold text-accent">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {notifications.length > 0 && (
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
              <button
                aria-label="Close notifications"
                className="grid size-7 place-items-center rounded-lg text-text-secondary transition-colors hover:bg-primary/60 hover:text-accent sm:hidden"
                onClick={() => setIsOpen(false)}
                type="button"
              >
                <X aria-hidden="true" size={16} weight="bold" />
              </button>
            </div>
          </header>

          {/* Phone Push Alerts Control Bar */}
          <div className="shrink-0 border-b border-accent/10 bg-surface/35 px-4 py-2.5">
            {pushState.supported ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                      pushState.subscribed ? 'bg-success/15 text-success' : 'bg-white text-accent'
                    }`}>
                      {pushState.subscribed ? (
                        <BellRinging aria-hidden="true" size={15} weight="fill" />
                      ) : pushState.permission === 'denied' ? (
                        <BellSlash aria-hidden="true" size={15} weight="duotone" />
                      ) : (
                        <DeviceMobile aria-hidden="true" size={15} weight="duotone" />
                      )}
                    </span>
                    <p className="truncate text-xs font-semibold text-accent">
                      {pushState.subscribed
                        ? 'Phone popup alerts are on'
                        : pushState.permission === 'denied'
                          ? 'Phone alerts blocked'
                          : 'Get WhatsApp-style popups'}
                    </p>
                  </div>
                  {pushState.permission !== 'denied' && (
                    <button
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[0.7rem] font-bold transition-colors disabled:opacity-60 ${
                        pushState.subscribed
                          ? 'border border-accent/20 bg-white text-text-secondary hover:bg-background hover:text-accent'
                          : 'bg-cta text-cta-ink hover:bg-cta-hover'
                      }`}
                      disabled={pushBusy}
                      onClick={() => void handleTogglePhoneAlerts()}
                      type="button"
                    >
                      {pushBusy
                        ? '...'
                        : pushState.subscribed
                          ? 'Turn off'
                          : 'Turn on'}
                    </button>
                  )}
                </div>
                {pushState.permission === 'denied' && (
                  <p className="text-[0.68rem] leading-4 text-text-secondary">
                    Open browser Site settings → Notifications → Allow to receive alerts on your phone.
                  </p>
                )}
                {pushFeedback && (
                  <p className="text-[0.68rem] font-medium text-text-secondary">
                    {pushFeedback}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[0.68rem] leading-4 text-text-secondary">
                Tip: Open Flatmate Finder in Chrome on Android to enable phone popup alerts.
              </p>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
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
                  New requests, matches, and messages appear here until you read them.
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
                        className="flex w-full items-start gap-3 bg-primary/20 px-4 py-3.5 text-left transition-colors hover:bg-primary/40 active:bg-primary/50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-accent"
                        onClick={() => void handleNotificationClick(item)}
                        type="button"
                      >
                        <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${config.tone}`}>
                          <Icon aria-hidden="true" size={17} weight="duotone" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-xs font-bold leading-5 text-accent">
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
                            <span aria-hidden="true">·</span>
                            <span className="text-accent/80">Tap to view &amp; clear</span>
                          </div>
                        </div>
                        <span
                          aria-label="Unread"
                          className="mt-2 size-2 shrink-0 rounded-full bg-cta"
                        />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>,
        document.body,
      )}

      {/* WhatsApp-style floating heads-up popup banner inside the app */}
      {toast && toastConfig && ToastIcon && typeof document !== 'undefined' && createPortal(
        <div
          aria-live="assertive"
          className="animate-slide-down fixed inset-x-3 top-3 z-[60] mx-auto max-w-md overflow-hidden rounded-2xl border border-accent/20 bg-white/98 shadow-[0_18px_45px_rgb(68_31_26_/_22%)] backdrop-blur-md"
          role="alert"
        >
          <div className="flex items-start gap-3 p-3.5">
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl shadow-sm ${toastConfig.tone}`}>
              <ToastIcon aria-hidden="true" size={20} weight="fill" />
            </span>
            <button
              className="min-w-0 flex-1 text-left"
              onClick={() => void handleNotificationClick(toast)}
              type="button"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-extrabold uppercase tracking-wider text-accent/80">
                  Flatmate Finder · {toastConfig.label}
                </p>
                <span className="shrink-0 text-[0.65rem] font-semibold text-text-secondary">
                  now
                </span>
              </div>
              <p className="mt-0.5 break-words text-sm font-bold leading-snug text-accent">
                {toastConfig.title(toast.actorName)}
              </p>
              <p className="mt-0.5 break-words text-xs leading-5 text-text-secondary">
                {toast.message}
              </p>
              <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-cta-ink">
                <span>View now</span>
                <ArrowRight aria-hidden="true" size={13} weight="bold" />
              </span>
            </button>
            <button
              aria-label="Dismiss notification banner"
              className="grid size-8 shrink-0 place-items-center rounded-xl text-text-secondary transition-colors hover:bg-background hover:text-accent"
              onClick={dismissToast}
              type="button"
            >
              <X aria-hidden="true" size={16} weight="bold" />
            </button>
          </div>
          <div aria-hidden="true" className="h-1 bg-gradient-to-r from-primary via-cta to-accent" />
        </div>,
        document.body,
      )}
    </>
  )
}
