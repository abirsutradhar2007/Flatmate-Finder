import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { config } from './env.js'

const firebaseApp = getApps().find((app) => app.name === '[DEFAULT]')
  ?? initializeApp({
    credential: cert({
      projectId: config.FIREBASE_PROJECT_ID,
      clientEmail: config.FIREBASE_CLIENT_EMAIL,
      privateKey: config.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  })

export const auth = getAuth(firebaseApp)
export const firestore = getFirestore(firebaseApp)
