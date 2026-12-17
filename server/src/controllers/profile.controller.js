import {
  createProfile,
  getProfile,
  updateProfile,
} from '../services/profile.service.js'
import { updateProfileAvailability } from '../services/availability.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const createProfileController = asyncHandler(async (req, res) => {
  const profile = await createProfile(req.user.uid, req.body)
  res.status(201).json({
    success: true,
    message: 'Profile created successfully',
    data: profile,
  })
})

export const getMyProfileController = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.uid)
  res.json({
    success: true,
    message: 'Profile retrieved successfully',
    data: profile,
  })
})

export const updateMyProfileController = asyncHandler(async (req, res) => {
  const profile = await updateProfile(req.user.uid, req.body)
  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: profile,
  })
})

export const updateMyAvailabilityController = asyncHandler(async (req, res) => {
  const data = await updateProfileAvailability(
    req.user.uid,
    req.body.availabilityStatus,
  )
  res.json({
    success: true,
    message: 'Profile availability updated',
    data,
  })
})
