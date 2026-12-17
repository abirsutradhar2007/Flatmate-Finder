import { Router } from 'express'
import {
  createProfileController,
  getMyProfileController,
  updateMyAvailabilityController,
  updateMyProfileController,
} from '../controllers/profile.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateRequest } from '../middleware/validateRequest.middleware.js'
import {
  createProfileSchema,
  profileAvailabilitySchema,
  updateProfileSchema,
} from '../schemas/profile.schema.js'

const router = Router()

router.post(
  '/',
  requireAuth,
  validateRequest({ body: createProfileSchema }),
  createProfileController,
)
router.get('/me', requireAuth, getMyProfileController)
router.patch(
  '/me/availability',
  requireAuth,
  validateRequest({ body: profileAvailabilitySchema }),
  updateMyAvailabilityController,
)
router.patch(
  '/me',
  requireAuth,
  validateRequest({ body: updateProfileSchema }),
  updateMyProfileController,
)

export default router
