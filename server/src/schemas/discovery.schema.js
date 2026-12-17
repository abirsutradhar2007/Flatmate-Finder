import { z } from 'zod'

export const discoveryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
  city: z.string().trim().min(1).transform((city) => city.toLowerCase()).optional(),
  minScore: z.coerce.number().min(0).max(100).optional(),
}).strict()
