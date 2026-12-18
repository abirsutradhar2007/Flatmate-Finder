import { ApiError, apiRequest } from './api.js'

function extractProfile(response) {
  if (
    response?.success !== true
    || !response.data
    || typeof response.data !== 'object'
    || Array.isArray(response.data)
  ) {
    throw new ApiError('The backend returned an unexpected profile response.', {
      code: 'INVALID_PROFILE_RESPONSE',
    })
  }

  return response.data
}

export async function getMyProfile({ signal } = {}) {
  const response = await apiRequest('/api/profiles/me', { signal })
  return extractProfile(response)
}

export async function createMyProfile(profileData) {
  const response = await apiRequest('/api/profiles', {
    method: 'POST',
    body: profileData,
  })
  return extractProfile(response)
}

export async function updateMyProfile(profileData) {
  const response = await apiRequest('/api/profiles/me', {
    method: 'PATCH',
    body: profileData,
  })
  return extractProfile(response)
}

export async function updateMyAvailability(availabilityStatus) {
  const response = await apiRequest('/api/profiles/me/availability', {
    method: 'PATCH',
    body: { availabilityStatus },
  })
  if (
    response?.success !== true
    || response.data?.availabilityStatus !== availabilityStatus
    || !Number.isInteger(response.data?.cancelledRequests)
    || response.data.cancelledRequests < 0
  ) {
    throw new ApiError('The backend returned an unexpected availability response.', {
      code: 'INVALID_AVAILABILITY_RESPONSE',
    })
  }
  return response.data
}
