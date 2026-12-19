import { describe, expect, it, vi } from 'vitest';
import { createPushService } from '../src/modules/push/push.service.js';
import { useTestApp } from './harness.js';

const { http, db, container, signIn } = useTestApp({
  WEB_PUSH_PUBLIC_KEY: 'A'.repeat(87),
  WEB_PUSH_PRIVATE_KEY: 'B'.repeat(43),
  WEB_PUSH_SUBJECT: 'mailto:push@example.com',
  FCM_PROJECT_ID: 'test-project',
});
const subscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/test',
  keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) },
};

describe('browser push', () => {
  it('only accepts supported HTTPS push services and scopes removal to the owner', async () => {
    const first = await signIn();
    const second = await signIn('01100000089');
    const post = (body: object) =>
      http.post('/v1/push/subscribe').set('Authorization', first.bearer).send(body);
    await post({ ...subscription, endpoint: 'https://127.0.0.1/private' }).expect(400);
    await post({ ...subscription, endpoint: 'https://fcm.googleapis.com.evil.test/send' }).expect(
      400,
    );
    await post(subscription).expect(200);
    await http
      .post('/v1/push/unsubscribe')
      .set('Authorization', second.bearer)
      .send({ endpoint: subscription.endpoint })
      .expect(200);
    expect(await db.pushSubscription.count()).toBe(1);
    await http
      .post('/v1/push/unsubscribe')
      .set('Authorization', first.bearer)
      .send({ endpoint: subscription.endpoint })
      .expect(200);
    expect(await db.pushSubscription.count()).toBe(0);
  });

  it('delivers once per device and retries a transient failure', async () => {
    const { user, bearer } = await signIn();
    await http
      .post('/v1/push/subscribe')
      .set('Authorization', bearer)
      .send(subscription)
      .expect(200);
    await db.notification.create({
      data: { userId: user.id, sourceKey: 'test', kind: 'GENERAL', title: 'تنبيه', body: 'رسالة' },
    });
    const send = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('temporary'))
      .mockResolvedValue();
    const push = createPushService(db, container.notifications, container.env, send);
    expect(await push.deliver()).toEqual({ sent: 0, failed: 1 });
    expect(await push.deliver()).toEqual({ sent: 1, failed: 0 });
    expect(await push.deliver()).toEqual({ sent: 0, failed: 0 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('removes expired browser subscriptions', async () => {
    const { user, bearer } = await signIn();
    await http
      .post('/v1/push/subscribe')
      .set('Authorization', bearer)
      .send(subscription)
      .expect(200);
    await db.notification.create({
      data: { userId: user.id, sourceKey: 'test', kind: 'GENERAL', title: 'تنبيه', body: 'رسالة' },
    });
    const push = createPushService(db, container.notifications, container.env, () =>
      Promise.reject(Object.assign(new Error('gone'), { statusCode: 410 })),
    );
    await push.deliver();
    expect(await db.pushSubscription.count()).toBe(0);
  });
});

describe('native push', () => {
  it('registers a device and sends only once using the native transport', async () => {
    const { user, bearer } = await signIn();
    const token = 'A'.repeat(60);
    await http
      .get('/v1/push/native')
      .set('Authorization', bearer)
      .expect(200)
      .then(({ body }) => {
        expect(body.configured).toBe(true);
      });
    await http
      .post('/v1/push/native/subscribe')
      .set('Authorization', bearer)
      .send({ token, platform: 'ANDROID' })
      .expect(200);
    await db.notification.create({
      data: {
        userId: user.id,
        sourceKey: 'native',
        kind: 'GENERAL',
        title: 'تنبيه',
        body: 'رسالة',
      },
    });
    const send = vi.fn<() => Promise<void>>().mockResolvedValue();
    const push = createPushService(db, container.notifications, container.env, undefined, send);
    expect(await push.deliver()).toEqual({ sent: 1, failed: 0 });
    expect(await push.deliver()).toEqual({ sent: 0, failed: 0 });
    expect(send).toHaveBeenCalledWith(token);
    await http
      .post('/v1/push/native/unsubscribe')
      .set('Authorization', bearer)
      .send({ token })
      .expect(200);
    expect(await db.pushSubscription.count()).toBe(0);
  });
});
