import { z } from 'zod';
import { endpoint } from '../../lib/http/endpoint.js';
import { isoDate } from '../../lib/http/schemas.js';
import type { TelegramService } from './telegram.service.js';

const status = z
  .object({ configured: z.boolean(), linked: z.boolean(), username: z.string().nullable() })
  .meta({ id: 'TelegramStatus' });
const code = z
  .object({ code: z.string(), url: z.url(), expiresAt: isoDate })
  .meta({ id: 'TelegramLinkCode' });

export function telegramEndpoints(telegram: TelegramService) {
  return [
    endpoint({
      method: 'get',
      path: '/telegram',
      tag: 'Telegram',
      access: 'user',
      summary: 'Get Telegram connection status',
      response: status,
      handler: ({ auth }) => telegram.status(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/telegram/link-code',
      tag: 'Telegram',
      access: 'user',
      summary: 'Create a short-lived Telegram linking URL',
      response: code,
      handler: ({ auth }) => telegram.linkCode(auth.userId),
    }),
    endpoint({
      method: 'delete',
      path: '/telegram/link',
      tag: 'Telegram',
      access: 'user',
      summary: 'Unlink Telegram and invalidate pending codes',
      response: null,
      handler: ({ auth }) => telegram.unlink(auth.userId),
    }),
  ];
}
