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

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().trim().url().max(2048),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().trim().min(10).max(512),
    auth: z.string().trim().min(6).max(512),
  }).strict(),
}).strict()

export const removePushSubscriptionSchema = z.object({
  endpoint: z.string().trim().url().max(2048),
}).strict()
