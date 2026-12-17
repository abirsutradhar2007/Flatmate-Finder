import { auth } from '../config/firebase.js'

const invalidTokenCodes = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
])

function unauthorized(res, message) {
  return res.status(401).json({
    success: false,
    message,
  })
}

export async function requireAuth(req, res, next) {
  const authorization = req.get('authorization')
  const match = authorization?.match(/^Bearer\s+(\S+)$/i)

  if (!match) {
    return unauthorized(res, 'A valid Bearer token is required')
  }

  try {
    const decodedToken = await auth.verifyIdToken(match[1])
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      emailVerified: decodedToken.email_verified ?? false,
      claims: decodedToken,
    }
    return next()
  } catch (error) {
    if (invalidTokenCodes.has(error.code)) {
      return unauthorized(res, 'Invalid or expired authentication token')
    }

    return next(error)
  }
}
