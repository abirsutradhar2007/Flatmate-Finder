import { ApiError, apiRequest } from './api.js'

export function sendConnectionRequest(receiverUid) {
  return apiRequest('/api/connections', {
    method: 'POST',
    body: { receiverUid },
  })
}

const connectionStatuses = new Set(['pending', 'accepted', 'rejected', 'cancelled'])

function isPagination(value) {
  return value
    && Number.isInteger(value.page)
    && Number.isInteger(value.limit)
    && Number.isInteger(value.total)
    && Number.isInteger(value.totalPages)
}

export async function getConnectionRequests(direction, {
  page = 1,
  limit = 10,
  signal,
} = {}) {
  if (direction !== 'incoming' && direction !== 'outgoing') {
    throw new TypeError('Connection request direction must be incoming or outgoing.')
  }

  const query = new URLSearchParams({ page: String(page), limit: String(limit) })
  const response = await apiRequest(`/api/connections/${direction}?${query}`, { signal })
  const data = response?.data
  if (
    response?.success !== true
    || !Array.isArray(data?.requests)
    || !isPagination(data.pagination)
    || !data.requests.every((request) => (
      request
      && typeof request.connectionId === 'string'
      && connectionStatuses.has(request.status)
      && request.user
      && typeof request.user.userId === 'string'
    ))
  ) {
    throw new ApiError('The backend returned an unexpected connection request response.', {
      code: 'INVALID_CONNECTION_REQUEST_RESPONSE',
    })
  }

  return data
}

async function updateConnectionRequest(connectionId, action, method, expectedStatus) {
  const response = await apiRequest(
    `/api/connections/${encodeURIComponent(connectionId)}/${action}`,
    { method },
  )
  const data = response?.data
  if (
    response?.success !== true
    || data?.connectionId !== connectionId
    || data?.status !== expectedStatus
    || (
      expectedStatus === 'accepted'
      && data.conversationId != null
      && typeof data.conversationId !== 'string'
    )
  ) {
    throw new ApiError('The backend returned an unexpected connection update response.', {
      code: 'INVALID_CONNECTION_UPDATE_RESPONSE',
    })
  }
  return data
}

export function acceptConnectionRequest(connectionId) {
  return updateConnectionRequest(connectionId, 'accept', 'POST', 'accepted')
}

export function rejectConnectionRequest(connectionId) {
  return updateConnectionRequest(connectionId, 'reject', 'POST', 'rejected')
}

export function cancelConnectionRequest(connectionId) {
  return updateConnectionRequest(connectionId, 'cancel', 'PATCH', 'cancelled')
}
