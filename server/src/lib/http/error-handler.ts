import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors.js';
import type { Logger } from '../logger.js';

const isBodyParseError = (error: unknown): error is { status: number; type: string } =>
  typeof error === 'object' &&
  error !== null &&
  'type' in error &&
  error.type === 'entity.parse.failed';

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _req, res, _next) => {
    if (error instanceof AppError) {
      res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      });
      return;
    }

    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Request validation failed',
          details: {
            issues: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
          },
        },
      });
      return;
    }

    if (isBodyParseError(error)) {
      res
        .status(400)
        .json({ error: { code: 'VALIDATION_FAILED', message: 'Malformed JSON body' } });
      return;
    }

    logger.error({ err: error }, 'Unhandled error');
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  };
}
