import { z } from 'zod';
import { httpsUrlSchema, optionalNullableString, uuidSchema, usernameSchema } from './common';

export const usernameParamsSchema = z.object({
  username: usernameSchema,
});

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    bio: optionalNullableString(500),
    avatarUrl: optionalNullableString(200000),
    showApps: z.boolean().optional(),
    isPrivate: z.boolean().optional(),
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'At least one profile field is required',
  });

export const uploadAvatarSchema = z.object({
  avatar: z.string().trim().startsWith('data:image/', {
    message: 'Avatar must be a valid image data URL',
  }),
});

export const searchProfileParamsSchema = z.object({
  query: z.string().trim().min(1).max(100),
});

export const profileLinkBodySchema = z.object({
  platform: z.string().trim().min(1).max(40),
  url: httpsUrlSchema,
  label: z.string().trim().min(1).max(80).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const updateProfileLinkBodySchema = z
  .object({
    platform: z.string().trim().min(1).max(40).optional(),
    url: httpsUrlSchema.optional(),
    label: z.string().trim().min(1).max(80).optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'At least one link field is required',
  });

export const profileLinkParamsSchema = z.object({
  linkId: uuidSchema,
});
