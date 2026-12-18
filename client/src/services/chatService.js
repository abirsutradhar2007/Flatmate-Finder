import { ApiError, apiRequest } from './api.js'

function isPagination(value) {
  return value
    && Number.isInteger(value.page)
    && Number.isInteger(value.limit)
    && Number.isInteger(value.total)
    && Number.isInteger(value.totalPages)
}

function isParticipant(value) {
  return value
    && typeof value.userId === 'string'
    && typeof value.name === 'string'
}

function isChat(value) {
  return value
    && typeof value.conversationId === 'string'
    && typeof value.connectionId === 'string'
    && isParticipant(value.otherParticipant)
    && (
      value.lastMessage === null
      || value.lastMessage === undefined
      || typeof value.lastMessage === 'string'
    )
    && (
      value.lastMessageAt === null
      || value.lastMessageAt === undefined
      || typeof value.lastMessageAt === 'string'
    )
}

export async function getChats({ page = 1, limit = 10, signal } = {}) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })
  const response = await apiRequest(`/api/chats?${query}`, { signal })
  const data = response?.data
  if (
    response?.success !== true
    || !Array.isArray(data?.chats)
    || !isPagination(data.pagination)
    || !data.chats.every(isChat)
  ) {
    throw new ApiError('The backend returned an unexpected chat list response.', {
      code: 'INVALID_CHAT_LIST_RESPONSE',
    })
  }
  return data
}

export async function getChat(conversationId, { signal } = {}) {
  const response = await apiRequest(
    `/api/chats/${encodeURIComponent(conversationId)}`,
    { signal },
  )
  const chat = response?.data
  if (
    response?.success !== true
    || chat?.conversationId !== conversationId
    || !isParticipant(chat.otherParticipant)
  ) {
    throw new ApiError('The backend returned an unexpected conversation response.', {
      code: 'INVALID_CHAT_RESPONSE',
    })
  }
  return chat
}
