import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../lib/errors.js';

export interface SmsSender {
  send(phone: string, message: string): Promise<void>;
}

export function createSmsSender(nodeEnv: string, logger: Logger): SmsSender {
  if (nodeEnv === 'production') {
    return {
      send() {
        return Promise.reject(new AppError('PROVIDER_DISABLED', 'No SMS provider is configured'));
      },
    };
  }

  return {
    send(phone, message) {
      logger.info({ phone, message }, 'SMS (development: not sent)');
      return Promise.resolve();
    },
  };
}
