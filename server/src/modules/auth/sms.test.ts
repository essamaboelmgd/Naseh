import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../lib/logger.js';
import { createSmsSender } from './sms.js';

function fakeLogger() {
  const info = vi.fn();
  return { logger: { info } as unknown as Logger, info };
}

describe('createSmsSender', () => {
  it('refuses to send in production until a provider is wired', async () => {
    const { logger } = fakeLogger();
    const sender = createSmsSender('production', logger);
    expect(sender.enabled).toBe(false);
    await expect(sender.send('+201012345678', 'x')).rejects.toThrow('No SMS provider');
  });

  it('writes the message to the log when production is set to log for testing', async () => {
    const { logger, info } = fakeLogger();
    const sender = createSmsSender('production', logger, 'log');
    expect(sender.enabled).toBe(true);
    await sender.send('+201012345678', 'code 123456');
    expect(info).toHaveBeenCalledOnce();
  });

  it('logs in development without any setting', async () => {
    const { logger, info } = fakeLogger();
    const sender = createSmsSender('development', logger);
    expect(sender.enabled).toBe(true);
    await sender.send('+201012345678', 'code 123456');
    expect(info).toHaveBeenCalledOnce();
  });
});
