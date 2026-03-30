import { z } from 'zod';
import { uuidSchema, usernameSchema } from './common';

export const userIdParamsSchema = z.object({
  userId: uuidSchema,
});

export const requestIdParamsSchema = z.object({
  requestId: uuidSchema,
});

export const profileIdParamsSchema = z.object({
  profileId: uuidSchema,
});

export const socialUsernameQuerySchema = z.object({
  username: usernameSchema.optional(),
});

export const followingFeedQuerySchema = z.object({
  suggestions: z.coerce.number().int().min(1).max(20).optional(),
});

export const discoverQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const friendRequestStatusBodySchema = z.object({
  status: z.enum(['accepted', 'rejected']),
});
