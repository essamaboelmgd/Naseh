import { json, type RequestHandler } from 'express';
import { AppError } from '../../lib/errors.js';
import { MAX_AUDIO_BASE64, MAX_IMAGE_BASE64 } from './media.schemas.js';

function parser(limit: number, message: string): RequestHandler {
  const parse: RequestHandler = json({ limit: limit + 1024, inflate: false });
  return (req, res, next) => {
    parse(req, res, (error?: unknown) => {
      next(error ? new AppError('VALIDATION_FAILED', message) : undefined);
    });
  };
}

export const receiptMediaParser = parser(MAX_IMAGE_BASE64, 'Invalid JSON or image exceeds 6 MB');
export const voiceMediaParser = parser(MAX_AUDIO_BASE64, 'Invalid JSON or audio exceeds 3 MB');
