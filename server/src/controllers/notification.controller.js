import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyNewMessage,
} from '../services/notification.service.js'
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
