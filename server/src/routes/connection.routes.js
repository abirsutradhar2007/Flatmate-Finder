import { Router } from 'express'
import {
  acceptConnectionRequestController,
  cancelConnectionRequestController,
  getIncomingRequestsController,
  getOutgoingRequestsController,
  rejectConnectionRequestController,
  sendConnectionRequestController,
} from '../controllers/connection.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import {
  connectionListQuerySchema,
  connectionParamsSchema,
  createConnectionSchema,
} from '../schemas/connection.schema.js'

const router = Router()

router.post(
  '/',
  requireAuth,
  validateRequest({ body: createConnectionSchema }),
  sendConnectionRequestController,
)
router.get(
  '/incoming',
  requireAuth,
  validateRequest({ query: connectionListQuerySchema }),
  getIncomingRequestsController,
)
router.get(
  '/outgoing',
  requireAuth,
  validateRequest({ query: connectionListQuerySchema }),
  getOutgoingRequestsController,
)
router.patch(
  '/:connectionId/cancel',
  requireAuth,
  validateRequest({ params: connectionParamsSchema }),
  cancelConnectionRequestController,
)
router.post(
  '/:connectionId/accept',
  requireAuth,
  validateRequest({ params: connectionParamsSchema }),
  acceptConnectionRequestController,
)
router.post(
  '/:connectionId/reject',
  requireAuth,
  validateRequest({ params: connectionParamsSchema }),
  rejectConnectionRequestController,
)

export default router
