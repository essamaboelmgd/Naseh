import { z } from 'zod';
import { endpoint } from '../../lib/http/endpoint.js';
import { idParams, isoDate } from '../../lib/http/schemas.js';
import type { NotificationService } from './notifications.service.js';

const item = z
  .object({
    id: z.uuid(),
    title: z.string(),
    body: z.string(),
    kind: z.enum(['BUDGET', 'PRICE', 'REMINDER', 'GENERAL']),
    link: z.string().nullable(),
    read: z.boolean(),
    createdAt: isoDate,
  })
  .meta({ id: 'Notification' });
const unread = z.object({ unreadCount: z.number().int().nonnegative() });

export function notificationEndpoints(notifications: NotificationService) {
  return [
    endpoint({
      method: 'get',
      path: '/notifications',
      tag: 'Notifications',
      summary: 'List notifications',
      access: 'user',
      response: unread.extend({ items: z.array(item) }),
      handler: ({ auth }) => notifications.list(auth.userId),
    }),
    endpoint({
      method: 'patch',
      path: '/notifications/:id/read',
      tag: 'Notifications',
      summary: 'Mark a notification read',
      access: 'user',
      params: idParams,
      response: item,
      handler: ({ auth, params }) => notifications.read(auth.userId, params.id),
    }),
    endpoint({
      method: 'post',
      path: '/notifications/read-all',
      tag: 'Notifications',
      summary: 'Mark all notifications read',
      access: 'user',
      response: unread,
      handler: ({ auth }) => notifications.readAll(auth.userId),
    }),
  ];
}
