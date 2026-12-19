import { ApiError, apiRequest } from './api.js'

export async function getNotifications({ limit = 20, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit) })
  const response = await apiRequest(`/api/notifications?${params.toString()}`, { signal })
  if (
    response?.success !== true
    || !Array.isArray(response.data?.notifications)
    || !Number.isInteger(response.data?.unreadCount)
  ) {
    throw new ApiError('The backend returned an unexpected notifications response.', {
      code: 'INVALID_NOTIFICATIONS_RESPONSE',
    })
  }
  return response.data
}

export async function markNotificationRead(notificationId) {
  const response = await apiRequest(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'PATCH' },
  )
  if (response?.success !== true || !response.data?.notification) {
    throw new ApiError('Could not update notification.', {
      code: 'INVALID_NOTIFICATION_RESPONSE',
    })
  }
  return response.data
}

export async function markAllNotificationsRead() {
  const response = await apiRequest('/api/notifications/read-all', {
    method: 'PATCH',
  })
  if (response?.success !== true) {
    throw new ApiError('Could not mark notifications as read.', {
      code: 'INVALID_NOTIFICATION_RESPONSE',
    })
  }
  return response.data
}

export async function sendMessageNotification({ conversationId, preview }) {
  const cleanPreview = typeof preview === 'string'
    ? preview.trim().slice(0, 120)
    : ''
  const response = await apiRequest('/api/notifications/message', {
    method: 'POST',
    body: cleanPreview ? { conversationId, preview: cleanPreview } : { conversationId },
  })
  return response?.data ?? null
}

export async function getPushPublicKey() {
  const response = await apiRequest('/api/notifications/push-key')
  if (response?.success !== true || typeof response.data?.publicKey !== 'string') {
    throw new ApiError('Could not retrieve push notification key.', {
      code: 'INVALID_PUSH_KEY_RESPONSE',
    })
  }
  return response.data.publicKey
}

export async function savePushSubscription(subscriptionJson) {
  const response = await apiRequest('/api/notifications/push-subscription', {
    method: 'POST',
    body: subscriptionJson,
  })
  if (response?.success !== true) {
    throw new ApiError('Could not save phone notification subscription.', {
      code: 'INVALID_PUSH_SUBSCRIPTION_RESPONSE',
    })
  }
  return response.data
}

export async function deletePushSubscription(endpoint) {
  const response = await apiRequest('/api/notifications/push-subscription', {
    method: 'DELETE',
    body: { endpoint },
  })
  return response?.data ?? null
}
