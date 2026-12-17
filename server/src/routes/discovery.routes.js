import { Router } from 'express'
import { discoverUsersController } from '../controllers/discovery.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import { discoveryQuerySchema } from '../schemas/discovery.schema.js'

const router = Router()

router.get(
  '/',
  requireAuth,
  validateRequest({ query: discoveryQuerySchema }),
  discoverUsersController,
)

export default router
