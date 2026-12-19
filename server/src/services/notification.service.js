import mongoose from 'mongoose'
import Connection from '../models/connection.model.js'
import Notification from '../models/notification.model.js'
import UserProfile from '../models/userProfile.model.js'
import { AppError } from '../utils/AppError.js'
import { sendNotificationEmailSafely } from './email.service.js'
import { sendPushNotificationSafely } from './push.service.js'

function toPublicNotification(notification) {
  return {
    notificationId: notification._id.toString(),
    type: notification.type,
    actorUid: notification.actorUid ?? null,
    actorName: notification.actorName ?? 'Someone',
    message: notification.message,
    link: notification.link ?? '/discover',
    read: Boolean(notification.read),
    createdAt: notification.createdAt instanceof Date
      ? notification.createdAt.toISOString()
      : notification.createdAt ?? null,
  }
}

export async function createNotificationSafely({
  recipientUid,
  actorUid = null,
  actorName = 'Someone',
  type,
  message,
  link = '/discover',
}) {
  if (mongoose.connection.readyState !== 1) {
    return null
  }
  if (!recipientUid || recipientUid === actorUid) {
    return null
  }
  try {
    const notification = await Notification.create({
      recipientUid,
      actorUid,
      actorName: actorName?.trim() || 'Someone',
      type,
      message,
      link,
      read: false,
    })
    const notificationId = notification._id.toString()
    void sendNotificationEmailSafely({
      recipientUid,
      actorName,
      type,
      message,
      link,
    })
    void sendPushNotificationSafely({
      recipientUid,
      notificationId,
      actorName,
      type,
      message,
      link,
    })
    return toPublicNotification(notification)
  } catch (error) {
    console.error('Failed to persist notification:', error)
    return null
  }
}

export async function listNotifications(firebaseUid, limit = 20) {
  const unreadFilter = { recipientUid: firebaseUid, read: false }
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(unreadFilter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    Notification.countDocuments(unreadFilter),
  ])

  return {
    notifications: notifications.map(toPublicNotification),
    unreadCount,
  }
}

export async function markNotificationRead(firebaseUid, notificationId) {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipientUid: firebaseUid,
    },
    { $set: { read: true } },
    { new: true },
  ).lean()

  if (!notification) {
    throw new AppError(404, 'Notification not found')
  }

  const unreadCount = await Notification.countDocuments({
    recipientUid: firebaseUid,
    read: false,
  })

  return {
    notification: toPublicNotification(notification),
    unreadCount,
  }
}

export async function markAllNotificationsRead(firebaseUid) {
  const result = await Notification.updateMany(
    { recipientUid: firebaseUid, read: false },
    { $set: { read: true } },
  )

  return {
    modifiedCount: result.modifiedCount ?? 0,
    unreadCount: 0,
  }
}

export async function notifyNewMessage(senderUid, { conversationId, preview }) {
  const connection = await Connection.findOne({
    _id: conversationId,
    conversationId,
    status: 'accepted',
  }).lean()

  if (!connection) {
    throw new AppError(404, 'Accepted conversation not found')
  }
  if (connection.senderUid !== senderUid && connection.receiverUid !== senderUid) {
    throw new AppError(403, 'You are not a participant in this conversation')
  }

  const recipientUid = connection.senderUid === senderUid
    ? connection.receiverUid
    : connection.senderUid
  const senderProfile = await UserProfile.findOne({ firebaseUid: senderUid })
    .select('name')
    .lean()
  const senderName = senderProfile?.name?.trim() || 'Your match'
  const cleanPreview = typeof preview === 'string' && preview.trim()
    ? `: "${preview.trim()}"`
    : '.'

  const notification = await Notification.create({
    recipientUid,
    actorUid: senderUid,
    actorName: senderName,
    type: 'chat_message',
    message: `${senderName} sent you a message${cleanPreview}`,
    link: `/chats/${encodeURIComponent(conversationId)}`,
    read: false,
  })
  const notificationId = notification._id.toString()
  void sendNotificationEmailSafely({
    recipientUid,
    actorName: senderName,
    type: 'chat_message',
    message: notification.message,
    link: notification.link,
  })
  void sendPushNotificationSafely({
    recipientUid,
    notificationId,
    actorName: senderName,
    type: 'chat_message',
    message: notification.message,
    link: notification.link,
  })

  return toPublicNotification(notification)
}
