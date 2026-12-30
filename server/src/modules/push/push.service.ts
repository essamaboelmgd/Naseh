import { sendNotification } from 'web-push';
import type { z } from 'zod';
import type { Env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import type { NotificationService } from '../notifications/notifications.service.js';
import { createFcmSender } from './fcm.js';
import { validPushEndpoint, type nativeSubscribeBody, type subscribeBody } from './push.schemas.js';

type SubscriptionInput = z.output<typeof subscribeBody>;
type Transport = (subscription: SubscriptionInput) => Promise<void>;
const MAX_ATTEMPTS = 5;
const CLAIM_TIMEOUT = 5 * 60_000;

export function createPushService(
  db: Database,
  notifications: NotificationService,
  env: Env,
  transport?: Transport,
  nativeTransport?: (token: string) => Promise<void>,
) {
  const configured = Boolean(
    env.WEB_PUSH_PUBLIC_KEY && env.WEB_PUSH_PRIVATE_KEY && env.WEB_PUSH_SUBJECT,
  );
  const nativeConfigured = Boolean(env.FCM_PROJECT_ID);
  const sendNative = nativeTransport ?? createFcmSender(env.FCM_PROJECT_ID);
  const send: Transport =
    transport ??
    (async (subscription) => {
      await sendNotification(
        subscription,
        JSON.stringify({
          title: 'ناصح',
          body: 'عندك تنبيه جديد',
          path: '/notifications',
        }),
        {
          TTL: 300,
          timeout: 10_000,
          vapidDetails: {
            subject: env.WEB_PUSH_SUBJECT,
            publicKey: env.WEB_PUSH_PUBLIC_KEY,
            privateKey: env.WEB_PUSH_PRIVATE_KEY,
          },
        },
      );
    });

  function status() {
    return { configured, publicKey: configured ? env.WEB_PUSH_PUBLIC_KEY : null };
  }

  async function subscribe(userId: string, input: SubscriptionInput) {
    if (!configured) throw new AppError('PROVIDER_DISABLED', 'Web push is not configured');
    const existing = await db.pushSubscription.findUnique({ where: { endpoint: input.endpoint } });
    if (existing && (existing.p256dh !== input.keys.p256dh || existing.auth !== input.keys.auth)) {
      throw new AppError('CONFLICT', 'Push subscription keys do not match');
    }
    if (existing && existing.userId !== userId) {
      await db.$transaction(async (tx) => {
        await tx.pushDelivery.deleteMany({ where: { subscriptionId: existing.id } });
        await tx.pushSubscription.update({
          where: { id: existing.id },
          data: { userId, createdAt: new Date() },
        });
      });
    } else if (!existing) {
      await db.pushSubscription.create({
        data: { userId, endpoint: input.endpoint, ...input.keys },
      });
    }
    return { enabled: true };
  }

  async function unsubscribe(userId: string, endpoint: string) {
    await db.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { enabled: false };
  }

  function nativeStatus() {
    return { configured: nativeConfigured };
  }

  async function subscribeNative(userId: string, input: z.output<typeof nativeSubscribeBody>) {
    if (!nativeConfigured) throw new AppError('PROVIDER_DISABLED', 'Native push is not configured');
    const endpoint = `fcm:${input.token}`;
    const existing = await db.pushSubscription.findUnique({ where: { endpoint } });
    if (existing && existing.platform !== input.platform) {
      throw new AppError('CONFLICT', 'Push platform does not match');
    }
    if (existing && existing.userId !== userId) {
      await db.$transaction(async (tx) => {
        await tx.pushDelivery.deleteMany({ where: { subscriptionId: existing.id } });
        await tx.pushSubscription.update({
          where: { id: existing.id },
          data: { userId, createdAt: new Date() },
        });
      });
    } else if (!existing) {
      await db.pushSubscription.create({
        data: {
          userId,
          endpoint,
          platform: input.platform,
          p256dh: '',
          auth: '',
        },
      });
    }
    return { enabled: true };
  }

  async function unsubscribeNative(userId: string, token: string) {
    await db.pushSubscription.deleteMany({
      where: { userId, endpoint: `fcm:${token}`, platform: { not: 'WEB' } },
    });
    return { enabled: false };
  }

  async function deliver() {
    if (!configured && !nativeConfigured) return { sent: 0, failed: 0 };
    const subscriptions = await db.pushSubscription.findMany({
      where: {
        platform: {
          in: [
            ...(configured ? ['WEB' as const] : []),
            ...(nativeConfigured ? ['ANDROID' as const, 'IOS' as const] : []),
          ],
        },
      },
    });
    let sent = 0;
    let failed = 0;
    const synced = new Set<string>();
    for (const subscription of subscriptions) {
      if (subscription.platform === 'WEB' && !validPushEndpoint(subscription.endpoint)) continue;
      if (!synced.has(subscription.userId)) {
        await notifications.sync(subscription.userId);
        synced.add(subscription.userId);
      }
      const items = await db.notification.findMany({
        where: {
          userId: subscription.userId,
          readAt: null,
          dismissedAt: null,
          createdAt: { gte: subscription.createdAt },
          deliveries: {
            none: {
              subscriptionId: subscription.id,
              OR: [{ status: 'SENT' }, { attempts: { gte: MAX_ATTEMPTS } }],
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });
      for (const item of items) {
        const key = { subscriptionId: subscription.id, notificationId: item.id };
        await db.pushDelivery.createMany({
          data: [{ ...key, status: 'PENDING' }],
          skipDuplicates: true,
        });
        const claim = await db.pushDelivery.updateMany({
          where: {
            ...key,
            attempts: { lt: MAX_ATTEMPTS },
            OR: [
              { status: 'PENDING' },
              { status: 'SENDING', updatedAt: { lt: new Date(Date.now() - CLAIM_TIMEOUT) } },
            ],
          },
          data: { status: 'SENDING', attempts: { increment: 1 } },
        });
        if (!claim.count) continue;
        try {
          if (subscription.platform === 'WEB') {
            await send({
              endpoint: subscription.endpoint,
              keys: { p256dh: subscription.p256dh, auth: subscription.auth },
            });
          } else {
            await sendNative(subscription.endpoint.slice(4));
          }
          await db.pushDelivery.updateMany({ where: key, data: { status: 'SENT' } });
          sent += 1;
        } catch (error) {
          const code =
            typeof error === 'object' && error !== null && 'statusCode' in error
              ? error.statusCode
              : null;
          const expired =
            typeof error === 'object' &&
            error !== null &&
            'expired' in error &&
            error.expired === true;
          if (code === 404 || code === 410 || expired) {
            await db.pushSubscription.deleteMany({ where: { id: subscription.id } });
            break;
          }
          await db.pushDelivery.updateMany({ where: key, data: { status: 'PENDING' } });
          failed += 1;
        }
      }
    }
    return { sent, failed };
  }
  return {
    status,
    subscribe,
    unsubscribe,
    nativeStatus,
    subscribeNative,
    unsubscribeNative,
    deliver,
  };
}

export type PushService = ReturnType<typeof createPushService>;
