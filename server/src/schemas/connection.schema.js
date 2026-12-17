import { z } from 'zod'

export const createConnectionSchema = z.object({
  receiverUid: z.string().trim().min(1).max(128),
}).strict()

export const connectionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
}).strict()

export const connectionParamsSchema = z.object({
  connectionId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid connection ID'),
}).strict()
