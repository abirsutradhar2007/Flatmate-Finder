import {
  deletePushSubscription,
  getPushPublicKey,
  savePushSubscription,
} from '../services/notificationService.js'

const SW_PATH = '/sw.js'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replaceAll('-', '+').replaceAll('_', '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined'
    && 'Notification' in window
    && 'serviceWorker' in navigator
    && 'PushManager' in window
  )
}

export async function registerNotificationServiceWorker() {
  if (!isPushSupported()) {
    return null
  }
  try {
    return await navigator.serviceWorker.register(SW_PATH, { scope: '/' })
  } catch {
    return null
  }
}

export async function getCurrentPushState() {
  if (!isPushSupported()) {
    return {
      supported: false,
      permission: 'unsupported',
      subscribed: false,
    }
  }

  const permission = Notification.permission
  try {
    const registration = await navigator.serviceWorker.getRegistration('/')
    const subscription = registration
      ? await registration.pushManager.getSubscription()
      : null
    return {
      supported: true,
      permission,
      subscribed: Boolean(subscription),
    }
  } catch {
    return {
      supported: true,
      permission,
      subscribed: false,
    }
  }
}

export async function enablePushNotifications() {
  if (!isPushSupported()) {
    throw new Error('Phone alerts are not supported in this browser. Try Chrome on Android.')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked in browser settings. Enable them in Site settings to get phone popups.'
        : 'Notification permission was not granted.',
    )
  }

  const registration = await registerNotificationServiceWorker()
    ?? await navigator.serviceWorker.ready
  const publicKey = await getPushPublicKey()

  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
  }

  const json = subscription.toJSON()
  await savePushSubscription({
    endpoint: json.endpoint,
    expirationTime: json.expirationTime ?? null,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  })

  return {
    supported: true,
    permission: 'granted',
    subscribed: true,
  }
}

export async function syncExistingPushSubscription() {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    return false
  }
  try {
    const registration = await registerNotificationServiceWorker()
    const subscription = await registration?.pushManager.getSubscription()
    if (!subscription) {
      return false
    }
    const json = subscription.toJSON()
    await savePushSubscription({
      endpoint: json.endpoint,
      expirationTime: json.expirationTime ?? null,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
    })
    return true
  } catch {
    return false
  }
}

export async function disablePushNotifications() {
  if (!isPushSupported()) {
    return { supported: false, permission: 'unsupported', subscribed: false }
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('/')
    const subscription = await registration?.pushManager.getSubscription()
    if (subscription) {
      const endpoint = subscription.endpoint
      await subscription.unsubscribe()
      await deletePushSubscription(endpoint).catch(() => {})
    }
  } catch {
    // Ignore errors when disabling locally.
  }
  return {
    supported: true,
    permission: Notification.permission,
    subscribed: false,
  }
}

export async function showSystemNotification({
  title,
  body,
  url = '/requests',
  notificationId = null,
  type = 'connection_request',
}) {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    return false
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('/')
      ?? await registerNotificationServiceWorker()
    if (!registration?.showNotification) {
      return false
    }
    await registration.showNotification(title || 'Flatmate Finder', {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: notificationId ? `ff-${notificationId}` : `ff-${type}-${Date.now()}`,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url, notificationId },
    })
    return true
  } catch {
    return false
  }
}
