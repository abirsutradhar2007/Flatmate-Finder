import UserProfile from '../models/userProfile.model.js'
import { AppError } from '../utils/AppError.js'

function assertBudgetRange(budgetMin, budgetMax) {
  if (budgetMax < budgetMin) {
    throw new AppError(400, 'Maximum budget must be greater than or equal to minimum budget')
  }
}

export async function createProfile(firebaseUid, profileData) {
  const existingProfile = await UserProfile.findOne({ firebaseUid })
  if (existingProfile) {
    throw new AppError(409, 'A profile already exists for this account')
  }

  const profile = new UserProfile({
    ...profileData,
    firebaseUid,
  })

  try {
    return await profile.save()
  } catch (error) {
    if (
      error.code === 11000
      && (error.keyPattern?.firebaseUid || error.keyValue?.firebaseUid)
    ) {
      throw new AppError(409, 'A profile already exists for this account')
    }
    throw error
  }
}

export async function getProfile(firebaseUid) {
  const profile = await UserProfile.findOne({ firebaseUid })
  if (!profile) {
    throw new AppError(404, 'Profile not found')
  }
  return profile
}

export async function updateProfile(firebaseUid, updates) {
  const profile = await getProfile(firebaseUid)
  const budgetMin = updates.budgetMin ?? profile.budgetMin
  const budgetMax = updates.budgetMax ?? profile.budgetMax

  assertBudgetRange(budgetMin, budgetMax)
  profile.set(updates)
  return profile.save()
}
