import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyNewMessage,
} from '../services/notification.service.js'
import {
  deletePushSubscription,
  getVapidPublicKey,
  savePushSubscription,
} from '../services/push.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const listNotificationsController = asyncHandler(async (req, res) => {
  const data = await listNotifications(req.user.uid, req.query.limit)
  res.json({
    success: true,
    message: 'Notifications retrieved successfully',
    data,
  })
})

export const markNotificationReadController = asyncHandler(async (req, res) => {
  const data = await markNotificationRead(req.user.uid, req.params.notificationId)
  res.json({
    success: true,
    message: 'Notification marked as read',
    data,
  })
})

export const markAllNotificationsReadController = asyncHandler(async (req, res) => {
  const data = await markAllNotificationsRead(req.user.uid)
  res.json({
    success: true,
    message: 'All notifications marked as read',
    data,
  })
})

export const notifyNewMessageController = asyncHandler(async (req, res) => {
  const data = await notifyNewMessage(req.user.uid, req.body)
  res.status(201).json({
    success: true,
    message: 'Message notification created',
    data,
  })
})

export const getPushKeyController = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    message: 'Push public key retrieved',
    data: { publicKey: getVapidPublicKey() },
  })
})

export const savePushSubscriptionController = asyncHandler(async (req, res) => {
  const data = await savePushSubscription(
    req.user.uid,
    req.body,
    req.headers['user-agent'] ?? '',
  )
  res.status(201).json({
    success: true,
    message: 'Phone notification alerts enabled',
    data,
  })
})

export const deletePushSubscriptionController = asyncHandler(async (req, res) => {
  const data = await deletePushSubscription(req.user.uid, req.body.endpoint)
  res.json({
    success: true,
    message: 'Phone notification alerts disabled',
    data,
  })
})
