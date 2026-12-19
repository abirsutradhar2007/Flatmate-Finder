import { z } from 'zod'

const normalizedText = z.string().trim().min(1)
const normalizedLocation = normalizedText.transform((location) => location.toLowerCase())

const MAX_PHOTO_DATA_URL_LENGTH = 350_000
const MAX_PHOTO_HTTPS_URL_LENGTH = 2048
const PHOTO_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/

function isValidPhotoUrl(value) {
  if (value.startsWith('data:')) {
    return value.length <= MAX_PHOTO_DATA_URL_LENGTH && PHOTO_DATA_URL_REGEX.test(value)
  }
  if (value.length > MAX_PHOTO_HTTPS_URL_LENGTH) {
    return false
  }
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const photoUrlSchema = z.union([
  z.null(),
  z.string().trim().refine(
    isValidPhotoUrl,
    'Profile photo must be a JPEG, PNG, or WebP image (max ~250 KB) or a valid https:// URL.',
  ),
])

const profileFields = {
  name: normalizedText.min(2).max(50),
  age: z.number().int().min(18),
  occupation: normalizedText.max(60),
  city: normalizedLocation,
  preferredLocations: z.array(normalizedLocation)
    .min(1)
    .transform((locations) => [...new Set(locations)]),
  budgetMin: z.number().min(1),
  budgetMax: z.number().min(1),
  foodPreference: z.enum(['vegetarian', 'non_vegetarian', 'vegan', 'no_preference']),
  smoking: z.enum(['yes', 'no', 'comfortable_with_smokers']),
  cleanliness: z.enum(['very_clean', 'moderate', 'relaxed']),
  moveInDate: z.coerce.date(),
  photoUrl: photoUrlSchema.optional(),
}

function validateBudgetRange(profile, context) {
  if (
    profile.budgetMin !== undefined
    && profile.budgetMax !== undefined
    && profile.budgetMax < profile.budgetMin
  ) {
    context.addIssue({
      code: 'custom',
      path: ['budgetMax'],
      message: 'Maximum budget must be greater than or equal to minimum budget',
    })
  }
}

export const createProfileSchema = z.object(profileFields)
  .strict()
  .superRefine(validateBudgetRange)

export const updateProfileSchema = z.object(profileFields)
  .partial()
  .strict()
  .superRefine((profile, context) => {
    if (Object.keys(profile).length === 0) {
      context.addIssue({
        code: 'custom',
        message: 'At least one profile field must be provided',
      })
    }

    validateBudgetRange(profile, context)
  })

export const profileAvailabilitySchema = z.object({
  availabilityStatus: z.enum(['active', 'paused', 'found']),
}).strict()
