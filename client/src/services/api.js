import { auth } from '../firebase/firebase.js'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
const DEFAULT_TIMEOUT_MS = 90_000

export class ApiError extends Error {
  constructor(message, { status = null, code = 'API_ERROR', details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function readResponse(response) {
  const text = await response.text()
  if (!text) {
    return null
  }

  try {
    return JSON.parse(text)
  } catch {
    return {
      invalidJson: true,
      message: text.slice(0, 500),
    }
  }
}

function isJsonBody(body) {
  if (body === null || typeof body !== 'object') {
    return false
  }
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    return false
  }
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
    return false
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return false
  }
  return true
}

export async function apiRequest(path, {
  method = 'GET',
  body,
  authRequired = true,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
} = {}) {
  if (!API_BASE_URL) {
    throw new ApiError('Set VITE_API_BASE_URL to the deployed backend URL.', {
      code: 'API_URL_MISSING',
    })
  }

  const headers = new Headers()
  let requestBody = body
  if (body !== undefined && isJsonBody(body)) {
    headers.set('Content-Type', 'application/json')
    requestBody = JSON.stringify(body)
  }

  if (authRequired) {
    const currentUser = auth.currentUser
    if (!currentUser) {
      throw new ApiError('Sign in before making this request.', {
        status: 401,
        code: 'AUTH_REQUIRED',
      })
    }

    try {
      headers.set('Authorization', `Bearer ${await currentUser.getIdToken()}`)
    } catch {
      throw new ApiError('Your sign-in session could not be refreshed. Please sign in again.', {
        status: 401,
        code: 'TOKEN_UNAVAILABLE',
      })
    }
  }

  const controller = new AbortController()
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const abortRequest = () => controller.abort(signal?.reason)

  if (signal?.aborted) {
    abortRequest()
  } else {
    signal?.addEventListener('abort', abortRequest, { once: true })
  }

  let response
  let payload
  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      method,
      headers,
      ...(requestBody !== undefined ? { body: requestBody } : {}),
      signal: controller.signal,
    })
    payload = await readResponse(response)
  } catch (error) {
    if (timedOut) {
      throw new ApiError('The backend took too long to respond. It may be waking from sleep; please try again.', {
        code: 'REQUEST_TIMEOUT',
      })
    }
    if (error.name === 'AbortError') {
      throw new ApiError('The request was cancelled.', { code: 'REQUEST_ABORTED' })
    }
    throw new ApiError('Could not reach the backend. Check your connection and try again.', {
      code: 'NETWORK_ERROR',
    })
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', abortRequest)
  }

  if (!response.ok) {
    const message = payload?.invalidJson
      ? `The backend returned an unexpected response (${response.status}). It may be starting; please try again.`
      : payload?.message || `The request failed (${response.status}).`
    throw new ApiError(message, {
      status: response.status,
      code: payload?.code || 'HTTP_ERROR',
      details: payload?.errors ?? null,
    })
  }

  if (payload?.invalidJson) {
    throw new ApiError('The backend returned a response that was not valid JSON.', {
      status: response.status,
      code: 'INVALID_RESPONSE',
    })
  }

  return payload
}
