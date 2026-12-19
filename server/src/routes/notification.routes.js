import { Router } from 'express'
import {
  deletePushSubscriptionController,
  getPushKeyController,
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  notifyNewMessageController,
  savePushSubscriptionController,
} from '../controllers/notification.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import {
  messageNotificationSchema,
  notificationParamsSchema,
  notificationQuerySchema,
  pushSubscriptionSchema,
  removePushSubscriptionSchema,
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
router.get('/push-key', getPushKeyController)
router.post(
  '/push-subscription',
  validateRequest({ body: pushSubscriptionSchema }),
  savePushSubscriptionController,
)
router.delete(
  '/push-subscription',
  validateRequest({ body: removePushSubscriptionSchema }),
  deletePushSubscriptionController,
)

export default router
