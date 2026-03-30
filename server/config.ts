const FALLBACK_JWT_SECRET = 'appstalker-secret-key-change-in-production';

const hasJwtSecret = Boolean(process.env.JWT_SECRET || process.env.SESSION_SECRET);

if (!hasJwtSecret) {
  console.warn(
    'WARNING: JWT_SECRET/SESSION_SECRET not set. Using insecure default secret. Set JWT_SECRET in production.'
  );
}

export const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || FALLBACK_JWT_SECRET;
