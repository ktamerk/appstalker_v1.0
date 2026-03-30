import { z } from 'zod';
import { appNameSchema, packageNameSchema, platformSchema, uuidSchema } from './common';

const appPayloadSchema = z.object({
  packageName: packageNameSchema,
  appName: appNameSchema,
  appIcon: z.union([z.string().trim().min(1), z.null()]).optional(),
  platform: platformSchema,
});

export const manualAppBodySchema = appPayloadSchema;

const selectedAppPayloadSchema = appPayloadSchema.extend({
  isVisible: z.boolean().optional(),
});

export const syncAppsBodySchema = z.object({
  apps: z.array(selectedAppPayloadSchema).max(500),
});

export const selectAppsBodySchema = syncAppsBodySchema;

export const packageNameParamsSchema = z.object({
  packageName: packageNameSchema,
});

export const commentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createCommentBodySchema = z
  .object({
    message: z.string().trim().min(2).max(1000).optional(),
    body: z.string().trim().min(2).max(1000).optional(),
    parentId: z.union([uuidSchema, z.null()]).optional(),
  })
  .refine((payload) => Boolean(payload.message ?? payload.body), {
    message: 'Comment must be at least 2 characters',
    path: ['message'],
  });

export const commentParamsSchema = z.object({
  packageName: packageNameSchema,
  commentId: uuidSchema,
});

export const visibilityParamsSchema = z.object({
  appId: uuidSchema,
});

export const visibilityBodySchema = z.object({
  isVisible: z.boolean(),
});

export const bulkVisibilityBodySchema = z.object({
  updates: z
    .array(
      z.object({
        packageName: packageNameSchema,
        isVisible: z.boolean(),
      })
    )
    .min(1)
    .max(500),
});

export const trendingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const searchUsersByAppParamsSchema = z.object({
  packageName: packageNameSchema,
});

export const searchUsersByAppQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const searchAppsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const catalogSearchQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const catalogFeaturedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).optional(),
});
