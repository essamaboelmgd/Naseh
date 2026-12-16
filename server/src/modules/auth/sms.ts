import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../lib/errors.js';

export interface SmsSender {
  send(phone: string, message: string): Promise<void>;
}

export function createSmsSender(
  nodeEnv: string,
  logger: Logger,
  provider: 'none' | 'log' = 'none',
): SmsSender {
  if (nodeEnv === 'production' && provider === 'none') {
    return {
      send() {
        return Promise.reject(new AppError('PROVIDER_DISABLED', 'No SMS provider is configured'));
      },
    };
  }

  return {
    send(phone, message) {
      logger.info({ phone, message }, 'SMS (logged, not sent)');
      return Promise.resolve();
    },
  };
}
