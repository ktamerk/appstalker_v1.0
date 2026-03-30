import { z } from 'zod';
import { appNameSchema, packageNameSchema, platformSchema, uuidSchema, usernameSchema } from './common';

export const collectionIdParamsSchema = z.object({
  id: uuidSchema,
});

export const collectionUserParamsSchema = z.object({
  username: usernameSchema,
});

const collectionAppSchema = z.object({
  packageName: packageNameSchema,
  appName: appNameSchema,
  appIcon: z.union([z.string().trim().min(1), z.null()]).optional(),
  platform: platformSchema.optional(),
  note: z.union([z.string().trim().max(280), z.null()]).optional(),
});

export const createCollectionBodySchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.union([z.string().trim().max(500), z.null()]).optional(),
  isPublic: z.boolean().optional().default(true),
  apps: z.array(collectionAppSchema).max(100).optional().default([]),
});

export const updateCollectionBodySchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.union([z.string().trim().max(500), z.null()]).optional(),
    isPublic: z.boolean().optional(),
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'At least one collection field is required',
  });

export const addCollectionAppBodySchema = collectionAppSchema;

export const collectionAppParamsSchema = z.object({
  id: uuidSchema,
  appId: uuidSchema,
});
