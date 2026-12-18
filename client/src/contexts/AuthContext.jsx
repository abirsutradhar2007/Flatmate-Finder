import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { auth } from '../firebase/firebase.js'
import { getMyProfile } from '../services/profileService.js'
import { AuthContext } from './authContext.js'

function getAuthErrorMessage(error) {
  const messages = {
    'auth/email-already-in-use': 'An account with this email already exists. Try signing in instead.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/user-not-found': 'The email or password is incorrect.',
    'auth/wrong-password': 'The email or password is incorrect.',
    'auth/weak-password': 'Choose a password with at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
    'auth/network-request-failed': 'Could not reach Firebase. Check your connection and try again.',
    'auth/user-disabled': 'This account has been disabled. Contact support for help.',
    'auth/operation-not-allowed': 'Email and password sign-in is not enabled for this project.',
  }
  return messages[error?.code] ?? 'Authentication failed. Please try again.'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState(null)
  const [authActionLoading, setAuthActionLoading] = useState(false)
  const [profileStatus, setProfileStatus] = useState('idle')
  const [profileError, setProfileError] = useState(null)
  const profileRequestId = useRef(0)
  const authActionInFlight = useRef(false)

  const loadProfile = useCallback(async (targetUser) => {
    const requestId = ++profileRequestId.current
    setProfile(null)
    setProfileError(null)
    setProfileStatus('loading')

    try {
      const nextProfile = await getMyProfile()
      if (nextProfile.firebaseUid !== targetUser.uid) {
        throw new Error('The backend profile does not match the signed-in account.')
      }
      if (
        profileRequestId.current === requestId
        && auth.currentUser?.uid === targetUser.uid
      ) {
        setProfile(nextProfile)
        setProfileStatus('complete')
        return { status: 'complete', profile: nextProfile }
      }
      return { status: 'stale' }
    } catch (error) {
      if (
        profileRequestId.current === requestId
        && auth.currentUser?.uid === targetUser.uid
      ) {
        if (error.status === 404 && error.message === 'Profile not found') {
          setProfile(null)
          setProfileStatus('missing')
          return { status: 'missing' }
        } else {
          setProfileError(error)
          setProfileStatus('error')
          return { status: 'error', error }
        }
      }
      return { status: 'stale' }
    }
  }, [])

  useEffect(() => {
    let active = true
    let unsubscribe = () => {}

    setPersistence(auth, browserLocalPersistence)
      .then(() => {
        if (!active) {
          return
        }

        unsubscribe = onAuthStateChanged(
          auth,
          (nextUser) => {
            setAuthError(null)
            setUser(nextUser)
            setAuthLoading(false)

            if (!nextUser) {
              profileRequestId.current += 1
              setProfile(null)
              setProfileError(null)
              setProfileStatus('idle')
              return
            }

            void loadProfile(nextUser)
          },
          (error) => {
            profileRequestId.current += 1
            setUser(null)
            setAuthError(error)
            setAuthLoading(false)
            setProfile(null)
            setProfileStatus('idle')
          },
        )
      })
      .catch((error) => {
        if (active) {
          setAuthError(error)
          setAuthLoading(false)
        }
      })

    return () => {
      active = false
      profileRequestId.current += 1
      unsubscribe()
    }
  }, [loadProfile])

  const refreshProfile = useCallback(() => {
    const currentUser = auth.currentUser
    if (!currentUser) {
      setProfile(null)
      setProfileStatus('idle')
      return Promise.resolve({ status: 'unauthenticated' })
    }
    return loadProfile(currentUser)
  }, [loadProfile])

  const setVerifiedProfile = useCallback((nextProfile) => {
    const currentUser = auth.currentUser
    if (!currentUser || nextProfile?.firebaseUid !== currentUser.uid) {
      throw new Error('The saved profile could not be matched to the signed-in account.')
    }

    profileRequestId.current += 1
    setProfile(nextProfile)
    setProfileError(null)
    setProfileStatus('complete')
  }, [])

  const runAuthAction = useCallback(async (action) => {
    if (authActionInFlight.current) {
      throw new Error('An authentication request is already in progress.')
    }

    authActionInFlight.current = true
    setAuthActionLoading(true)
    try {
      return await action()
    } catch (error) {
      throw new Error(getAuthErrorMessage(error), { cause: error })
    } finally {
      authActionInFlight.current = false
      setAuthActionLoading(false)
    }
  }, [])

  const signup = useCallback((email, password) => (
    runAuthAction(() => createUserWithEmailAndPassword(auth, email, password))
  ), [runAuthAction])

  const login = useCallback((email, password) => (
    runAuthAction(() => signInWithEmailAndPassword(auth, email, password))
  ), [runAuthAction])

  const logout = useCallback(() => (
    runAuthAction(() => signOut(auth))
  ), [runAuthAction])

  const value = useMemo(() => ({
    user,
    profile,
    authLoading,
    authError,
    authActionLoading,
    profileStatus,
    profileError,
    refreshProfile,
    setVerifiedProfile,
    signup,
    login,
    logout,
  }), [
    user,
    profile,
    authLoading,
    authError,
    authActionLoading,
    profileStatus,
    profileError,
    refreshProfile,
    setVerifiedProfile,
    signup,
    login,
    logout,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
