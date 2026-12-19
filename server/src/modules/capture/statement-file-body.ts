import { json, type RequestHandler } from 'express';
import { AppError } from '../../lib/errors.js';
import { MAX_STATEMENT_BASE64 } from './capture.schemas.js';

const parse: RequestHandler = json({ limit: MAX_STATEMENT_BASE64 + 1024, inflate: false });

export const statementFileBody: RequestHandler = (req, res, next) => {
  parse(req, res, (error?: unknown) => {
    if (error) {
      next(new AppError('VALIDATION_FAILED', 'Invalid statement JSON or file exceeds 4 MiB'));
      return;
    }
    next();
  });
};
