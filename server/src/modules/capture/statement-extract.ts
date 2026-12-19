import { fork } from 'node:child_process';
import { once } from 'node:events';
import { MAX_STATEMENT_FILE_BYTES } from './capture.schemas.js';
import { AppError } from '../../lib/errors.js';
import type { z } from 'zod';
import type { statementExtractBody, statementExtractResult } from './capture.schemas.js';

type Input = z.output<typeof statementExtractBody>;
type Result = z.output<typeof statementExtractResult>;
let active = 0;

export async function extractStatement(input: Input): Promise<Result> {
  const bytes = Buffer.from(input.base64, 'base64');
  if (bytes.length > MAX_STATEMENT_FILE_BYTES)
    throw new AppError('VALIDATION_FAILED', 'File exceeds 4 MiB');
  if (bytes.toString('base64') !== input.base64)
    throw new AppError('VALIDATION_FAILED', 'Use canonical base64 file contents');
  if (active >= 2)
    throw new AppError('RATE_LIMITED', 'Statement extraction is busy. Try again later');

  active++;
  try {
    const extension = import.meta.url.endsWith('.ts') ? 'ts' : 'js';
    const worker = fork(new URL('./statement.worker.' + extension, import.meta.url), {
      execArgv: ['--max-old-space-size=96', '--max-semi-space-size=8', '--stack-size=4096'],
      env: {},
      silent: true,
      serialization: 'advanced',
    });
    const closed = once(worker, 'close').catch(() => undefined);
    worker.stdout?.resume();
    worker.stderr?.resume();
    try {
      return await new Promise<Result>((resolve, reject) => {
        const invalid = (message: string) => {
          reject(new AppError('VALIDATION_FAILED', message));
        };
        const timer = setTimeout(() => {
          invalid('Statement extraction timed out');
        }, 5000);
        worker.once('message', (message: { result?: Result; error?: string }) => {
          clearTimeout(timer);
          if (message.result) resolve(message.result);
          else invalid(message.error ?? 'Invalid or unsupported statement file');
        });
        worker.once('error', () => {
          clearTimeout(timer);
          invalid('Statement exceeded extraction limits or is unsupported');
        });
        worker.once('exit', () => {
          clearTimeout(timer);
          invalid('Statement extraction could not complete');
        });
        worker.send({ format: input.format, bytes }, (error) => {
          if (error) {
            clearTimeout(timer);
            invalid('Statement extraction could not start');
          }
        });
      });
    } finally {
      worker.kill('SIGKILL');
      await closed;
    }
  } finally {
    active--;
  }
}
