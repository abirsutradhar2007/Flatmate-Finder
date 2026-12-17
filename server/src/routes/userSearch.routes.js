import { Router } from 'express'
import { searchUsersController } from '../controllers/userSearch.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import { userSearchQuerySchema } from '../schemas/userSearch.schema.js'

const router = Router()

router.get(
  '/users',
  requireAuth,
  validateRequest({ query: userSearchQuerySchema }),
  searchUsersController,
)

export default router
