import { createRequire } from 'node:module';
import type { Logger } from 'pino';

const require = createRequire(import.meta.url);

export function requestProtection(
  mode: 'monitor' | 'block',
  origins: string[],
  logger: Pick<Logger, 'warn' | 'error'>,
) {
  const wiqa = require('wiqa') as typeof import('wiqa');
  return wiqa.express({
    mode,
    logger,
    trustedOrigins: origins,
    crossSite: mode === 'block' ? 'block' : 'log',
  });
}
