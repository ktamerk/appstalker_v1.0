import { z } from 'zod';
import { uuidSchema } from './common';

export const notificationIdParamsSchema = z.object({
  notificationId: uuidSchema,
});
