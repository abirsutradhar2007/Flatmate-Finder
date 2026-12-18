import { ApiError, apiRequest } from './api.js'

function isPagination(value) {
  return value
    && Number.isInteger(value.page)
    && Number.isInteger(value.limit)
    && Number.isInteger(value.total)
    && Number.isInteger(value.totalPages)
}

export async function getAcceptedMatches({ page = 1, limit = 10, signal } = {}) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })
  const response = await apiRequest(`/api/chats?${query}`, { signal })
  const data = response?.data
  if (
    response?.success !== true
    || !Array.isArray(data?.chats)
    || !isPagination(data.pagination)
    || !data.chats.every((chat) => (
      chat
      && typeof chat.connectionId === 'string'
      && chat.otherParticipant
      && typeof chat.otherParticipant.userId === 'string'
      && (
        chat.conversationId === null
        || chat.conversationId === undefined
        || typeof chat.conversationId === 'string'
      )
    ))
  ) {
    throw new ApiError('The backend returned an unexpected accepted matches response.', {
      code: 'INVALID_MATCHES_RESPONSE',
    })
  }

  return data
}
