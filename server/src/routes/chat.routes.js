import { Router } from 'express'
import { getChatController, listChatsController } from '../controllers/chat.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import { chatListQuerySchema, chatParamsSchema } from '../schemas/chat.schema.js'

const router = Router()

router.get(
  '/',
  requireAuth,
  validateRequest({ query: chatListQuerySchema }),
  listChatsController,
)
router.get(
  '/:conversationId',
  requireAuth,
  validateRequest({ params: chatParamsSchema }),
  getChatController,
)

export default router
