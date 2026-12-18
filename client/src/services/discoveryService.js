import { ApiError, apiRequest } from './api.js'

export async function discoverUsers({ page = 1, limit = 10, city, minScore } = {}, { signal } = {}) {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  if (city) {
    query.set('city', city)
  }
  if (minScore !== undefined) {
    query.set('minScore', String(minScore))
  }

  const response = await apiRequest(`/api/discover?${query}`, { signal })
  const result = response?.data
  if (
    response?.success !== true
    || !Array.isArray(result?.users)
    || !result.pagination
    || !Number.isInteger(result.pagination.page)
    || !Number.isInteger(result.pagination.limit)
    || !Number.isInteger(result.pagination.total)
    || !Number.isInteger(result.pagination.totalPages)
    || !result.users.every((candidate) => (
      candidate
      && typeof candidate === 'object'
      && typeof candidate.userId === 'string'
    ))
  ) {
    throw new ApiError('The backend returned an unexpected discovery response.', {
      code: 'INVALID_DISCOVERY_RESPONSE',
    })
  }

  return result
}
