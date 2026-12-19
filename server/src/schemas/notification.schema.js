import { z } from 'zod'

const objectIdRegex = /^[0-9a-fA-F]{24}$/

export const notificationParamsSchema = z.object({
  notificationId: z.string().trim().regex(objectIdRegex, 'Invalid notification ID'),
}).strict()

export const notificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
}).strict()

export const messageNotificationSchema = z.object({
  conversationId: z.string().trim().regex(objectIdRegex, 'Invalid conversation ID'),
  preview: z.string().trim().max(120).optional(),
}).strict()
