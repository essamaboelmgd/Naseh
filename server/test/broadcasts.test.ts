import express from 'express';
import supertest from 'supertest';
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../src/lib/http/error-handler.js';
import { mountEndpoints } from '../src/lib/http/mount.js';
import { createAuthGuards } from '../src/middleware/authenticate.js';
import { broadcastEndpoints } from '../src/modules/broadcasts/broadcasts.routes.js';
import { createBroadcastsService } from '../src/modules/broadcasts/broadcasts.service.js';
import { createBroadcastBody } from '../src/modules/broadcasts/broadcasts.schemas.js';
import { createPushService } from '../src/modules/push/push.service.js';
import { useTestApp } from './harness.js';

const { container, db, http, signIn, signInAsAdmin } = useTestApp();
const broadcasts = createBroadcastsService({ db });

describe('admin broadcasts', () => {
  it('validates local links and selected audiences skip suspended and demo users', async () => {
    const active = await signIn('01055555551');
    const suspended = await signIn('01055555552');
    const demo = await signIn('01055555553');
    const admin = await signInAsAdmin();
    await db.user.update({ where: { id: suspended.user.id }, data: { status: 'SUSPENDED' } });
    await db.user.update({
      where: { id: demo.user.id },
      data: { demoExpiresAt: new Date(Date.now() + 60_000) },
    });

    const parsed = createBroadcastBody.parse({
      id: '319eb7b5-6a93-4cab-86eb-fca0fdcce349',
      title: 'Maintenance',
      body: 'A short service update',
      link: '/settings/notifications?from=admin',
      audience: 'SELECTED',
      userIds: [active.user.id, suspended.user.id, demo.user.id],
    });
    if (parsed.audience !== 'SELECTED') throw new Error('Expected a selected audience');
    const input = parsed;
    expect(input.link).toBe('/settings/notifications?from=admin');
    for (const link of ['https://example.test', '//example.test', '/a//b', '/a\\b']) {
      expect(createBroadcastBody.safeParse({ ...input, link }).success).toBe(false);
    }

    const preview = await broadcasts.preview({ audience: 'SELECTED', userIds: input.userIds });
    expect(preview.recipients).toBe(1);
    const first = await broadcasts.create(admin.user.id, input);
    expect(first).toMatchObject({ sentCount: 1, readCount: 0, audience: 'SELECTED' });

    const notification = await db.notification.findFirstOrThrow({
      where: { broadcastId: input.id, userId: active.user.id },
    });
    expect(notification.link).toBe(input.link);
    expect(
      await db.notification.count({ where: { broadcastId: input.id, userId: suspended.user.id } }),
    ).toBe(0);
    expect(
      await db.notification.count({ where: { broadcastId: input.id, userId: demo.user.id } }),
    ).toBe(0);

    await container.notifications.sync(active.user.id);
    expect(await db.notification.findUnique({ where: { id: notification.id } })).not.toBeNull();
    const inbox = await http
      .get('/v1/notifications')
      .set('Authorization', `Bearer ${active.accessToken}`)
      .expect(200);
    expect(inbox.body.items).toContainEqual(
      expect.objectContaining({ id: notification.id, link: input.link }),
    );

    const replay = await broadcasts.create(admin.user.id, {
      ...input,
      userIds: [...input.userIds].reverse(),
    });
    expect(replay).toMatchObject({ id: first.id, sentCount: 1 });
    expect(await db.broadcast.count({ where: { id: input.id } })).toBe(1);
    expect(await db.notification.count({ where: { broadcastId: input.id } })).toBe(1);
    await expect(
      broadcasts.create(admin.user.id, { ...input, title: 'Changed content' }),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
      status: 409,
    });

    await db.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
    const listed = await broadcasts.list(1, 20);
    expect(listed.items[0]).toMatchObject({ id: input.id, sentCount: 1, readCount: 1 });
  });

  it('delivers broadcast notifications through the existing push worker', async () => {
    const member = await signIn('01055555554');
    const admin = await signInAsAdmin();
    await db.pushSubscription.create({
      data: {
        userId: member.user.id,
        platform: 'ANDROID',
        endpoint: 'fcm:test-device-token',
        p256dh: '',
        auth: '',
      },
    });
    const input = createBroadcastBody.parse({
      id: '3b6ce59d-df55-43b5-b3f8-5568bc93d681',
      title: 'Hello',
      body: 'A broadcast notification',
      audience: 'SELECTED',
      userIds: [member.user.id],
    });
    await broadcasts.create(admin.user.id, input);

    const tokens: string[] = [];
    const push = createPushService(
      db,
      container.notifications,
      { ...container.env, FCM_PROJECT_ID: 'test-project' },
      undefined,
      (token) => {
        tokens.push(token);
        return Promise.resolve();
      },
    );
    const delivered = await push.deliver();
    expect(delivered).toEqual({ sent: 1, failed: 0 });
    expect(tokens).toEqual(['test-device-token']);
  });

  it('protects broadcast endpoints from non-admin users', async () => {
    const regular = await signIn('01055555555');
    const guards = {
      ...createAuthGuards(container.db, container.tokens, false),
      financialRequests: container.financialRequests,
      currencyWrite: container.currencyWrite,
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/v1/admin',
      mountEndpoints(new OpenAPIRegistry(), '/v1/admin', broadcastEndpoints(broadcasts), guards),
    );
    app.use(errorHandler(container.logger));

    await supertest(app)
      .post('/v1/admin/broadcasts/preview')
      .set('Authorization', regular.bearer)
      .send({ audience: 'ALL' })
      .expect(403);
  });
});
