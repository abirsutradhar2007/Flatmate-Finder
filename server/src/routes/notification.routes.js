import { Router } from 'express'
import {
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  notifyNewMessageController,
} from '../controllers/notification.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import {
  messageNotificationSchema,
  notificationParamsSchema,
  notificationQuerySchema,
} from '../schemas/notification.schema.js'

const router = Router()

router.use(requireAuth)

router.get(
  '/',
  validateRequest({ query: notificationQuerySchema }),
  listNotificationsController,
)
router.patch('/read-all', markAllNotificationsReadController)
router.patch(
  '/:notificationId/read',
  validateRequest({ params: notificationParamsSchema }),
  markNotificationReadController,
)
router.post(
  '/message',
  validateRequest({ body: messageNotificationSchema }),
  notifyNewMessageController,
)

export default router
