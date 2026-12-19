/* Flatmate Finder Service Worker — Web Push Notifications */

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let payload = {}
  if (event.data) {
    try {
      payload = event.data.json()
    } catch {
      payload = { body: event.data.text() }
    }
  }

  const title = payload.title || 'Flatmate Finder'
  const url = typeof payload.url === 'string' && payload.url.startsWith('/')
    ? payload.url
    : '/requests'

  const options = {
    body: payload.body || 'You have a new update on Flatmate Finder.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag || `ff-${payload.type || 'alert'}-${Date.now()}`,
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url,
      notificationId: payload.notificationId ?? null,
    },
    actions: [
      { action: 'open', title: 'View' },
    ],
  }

  event.waitUntil(
    self.registration.showNotification(title, options),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetPath = typeof event.notification.data?.url === 'string'
    && event.notification.data.url.startsWith('/')
    ? event.notification.data.url
    : '/requests'
  const targetUrl = new URL(targetPath, self.location.origin).href

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.postMessage({
            type: 'FF_NOTIFICATION_CLICK',
            url: targetPath,
            notificationId: event.notification.data?.notificationId ?? null,
          })
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
