import { Response } from 'express';

export class ServiceError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'ServiceError';
    this.statusCode = statusCode;
  }
}

export const handleRouteError = (
  res: Response,
  error: unknown,
  logContext: string,
  fallbackMessage: string
) => {
  if (error instanceof ServiceError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  console.error(`${logContext}:`, error);
  return res.status(500).json({ error: fallbackMessage });
};
