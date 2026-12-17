import { z } from 'zod'

const normalizedText = z.string().trim().min(1)
const normalizedLocation = normalizedText.transform((location) => location.toLowerCase())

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
