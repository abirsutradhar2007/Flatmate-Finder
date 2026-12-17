import { z } from 'zod'

export const userSearchQuerySchema = z.object({
  q: z.string().trim().min(2),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(10),
}).strict()
