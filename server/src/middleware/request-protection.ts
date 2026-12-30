import { createRequire } from 'node:module';
import type { Logger } from 'pino';

const require = createRequire(import.meta.url);

const FAILED_SIGN_INS_BEFORE_LOCK = 10;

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
    // One nginx sits in front of the API, the same as Express's own `trust proxy` setting.
    clientIpHeader: 'x-forwarded-for',
    trustedProxies: 1,
    loginLimit: FAILED_SIGN_INS_BEFORE_LOCK,
    crossSite: mode === 'block' ? 'block' : 'log',
  });
}
