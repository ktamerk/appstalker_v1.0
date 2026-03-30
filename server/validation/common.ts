import { z } from 'zod';

export const uuidSchema = z.string().uuid();
export const usernameSchema = z.string().trim().min(1).max(50);
export const packageNameSchema = z.string().trim().min(1).max(255);
export const appNameSchema = z.string().trim().min(1).max(120);
export const platformSchema = z.enum(['android', 'ios']).default('android');
export const httpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//i.test(value), {
    message: 'URL must start with http or https',
  });
export const optionalNullableString = (maxLength: number) =>
  z
    .union([z.string().trim().max(maxLength), z.null()])
    .optional();
