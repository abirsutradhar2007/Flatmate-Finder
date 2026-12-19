import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import {
  generateVAPIDKeys,
  sendNotification as sendWebPushNotification,
  setVapidDetails,
} from 'web-push'
import { config } from '../config/env.js'
import PushSubscription from '../models/pushSubscription.model.js'

const LOCAL_VAPID_PATH = fileURLToPath(new URL('../../.vapid-keys.json', import.meta.url))

let cachedVapidKeys = null
let configuredSubject = null

const pushTitleByType = {
  connection_request: (actorName) => `${actorName} sent a request`,
  connection_accepted: (actorName) => `${actorName} accepted your request`,
  chat_message: (actorName) => `${actorName}`,
}

function loadOrCreateVapidKeys() {
  if (cachedVapidKeys) {
    return cachedVapidKeys
  }

  if (config.VAPID_PUBLIC_KEY && config.VAPID_PRIVATE_KEY) {
    cachedVapidKeys = {
      publicKey: config.VAPID_PUBLIC_KEY,
      privateKey: config.VAPID_PRIVATE_KEY,
    }
    return cachedVapidKeys
  }

  try {
    if (fs.existsSync(LOCAL_VAPID_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_VAPID_PATH, 'utf8'))
      if (parsed?.publicKey && parsed?.privateKey) {
        cachedVapidKeys = {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
        }
        return cachedVapidKeys
      }
    }
  } catch (error) {
    console.warn('Could not read local VAPID keys file, regenerating:', error.message)
  }

  const generated = generateVAPIDKeys()
  cachedVapidKeys = generated
  try {
    fs.writeFileSync(LOCAL_VAPID_PATH, JSON.stringify(generated, null, 2), 'utf8')
  } catch (error) {
    console.warn('Could not persist local VAPID keys:', error.message)
  }
  return cachedVapidKeys
}

function ensureWebPushConfigured() {
  const keys = loadOrCreateVapidKeys()
  const subject = config.VAPID_SUBJECT
    || (config.SMTP_USER ? `mailto:${config.SMTP_USER}` : 'mailto:notifications@flatmatefinder.app')

  if (configuredSubject !== subject) {
    setVapidDetails(subject, keys.publicKey, keys.privateKey)
    configuredSubject = subject
  }

  return keys
}

export function getVapidPublicKey() {
  return ensureWebPushConfigured().publicKey
}

export async function savePushSubscription(userUid, subscription, userAgent = '') {
  const saved = await PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      $set: {
        userUid,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 300) : '',
      },
    },
    { upsert: true, new: true, runValidators: true },
  ).lean()

  return {
    subscriptionId: saved._id.toString(),
    endpoint: saved.endpoint,
  }
}

export async function deletePushSubscription(userUid, endpoint) {
  const result = await PushSubscription.deleteOne({ userUid, endpoint })
  return { deletedCount: result.deletedCount ?? 0 }
}

export function buildPushPayload({
  notificationId = null,
  actorName = 'Flatmate Finder',
  type = 'connection_request',
  message = 'You have a new update on Flatmate Finder.',
  link = '/requests',
}) {
  const safeActor = actorName?.trim() || 'Flatmate Finder'
  const titleBuilder = pushTitleByType[type]
  const title = titleBuilder ? titleBuilder(safeActor) : 'Flatmate Finder'
  const safeUrl = typeof link === 'string' && link.startsWith('/') ? link : '/discover'

  return JSON.stringify({
    title,
    body: message,
    type,
    notificationId,
    url: safeUrl,
    tag: notificationId ? `ff-${notificationId}` : `ff-${type}-${Date.now()}`,
  })
}

export async function sendPushNotificationSafely(
  {
    recipientUid,
    notificationId = null,
    actorName = 'Flatmate Finder',
    type = 'connection_request',
    message,
    link = '/discover',
  },
  dependencies = {},
) {
  if (!recipientUid) {
    return { sent: 0, failed: 0, removed: 0, reason: 'missing_recipient' }
  }

  const findSubscriptions = dependencies.findSubscriptions
    ?? (() => (mongoose.connection.readyState === 1
      ? PushSubscription.find({ userUid: recipientUid }).lean()
      : Promise.resolve([])))
  const removeSubscription = dependencies.removeSubscription
    ?? ((id) => PushSubscription.deleteOne({ _id: id }))
  const sendNotification = dependencies.sendNotification
    ?? ((sub, payload) => {
      ensureWebPushConfigured()
      return sendWebPushNotification(sub, payload, { TTL: 60 * 60 * 24 })
    })

  let subscriptions
  try {
    subscriptions = await findSubscriptions()
  } catch (error) {
    console.error('Failed to load push subscriptions:', error.message)
    return { sent: 0, failed: 0, removed: 0, reason: 'db_error' }
  }

  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    return { sent: 0, failed: 0, removed: 0, reason: 'no_subscriptions' }
  }

  const payload = buildPushPayload({
    notificationId,
    actorName,
    type,
    message,
    link,
  })

  let sent = 0
  let failed = 0
  let removed = 0

  await Promise.all(subscriptions.map(async (sub) => {
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth,
          },
        },
        payload,
      )
      sent += 1
    } catch (error) {
      failed += 1
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        try {
          if (sub._id) {
            await removeSubscription(sub._id)
            removed += 1
          }
        } catch {
          // Ignore cleanup errors.
        }
      } else {
        console.warn('Web push delivery failed:', error?.statusCode ?? error?.message)
      }
    }
  }))

  return { sent, failed, removed }
}
