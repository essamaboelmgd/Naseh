import { describe, expect, it, vi } from 'vitest';
import { DAY } from '../src/lib/time.js';
import { useTestApp } from './harness.js';

const { http, container, signIn } = useTestApp();

describe('plans', () => {
  it('lists the three plans with limits, publicly', async () => {
    const response = await http.get('/v1/plans').expect(200);
    expect(response.body.plans.map((plan: { code: string }) => plan.code)).toEqual([
      'FREE',
      'PREMIUM',
      'FAMILY',
    ]);
    expect(response.body.plans[2].limits.familyMembers).toBe(5);
  });
});

describe('trial', () => {
  it('starts a 7-day Premium trial once', async () => {
    const { bearer } = await signIn();
    const started = await http
      .post('/v1/subscription/trial')
      .set('Authorization', bearer)
      .expect(201);
    expect(started.body).toMatchObject({
      planCode: 'PREMIUM',
      status: 'TRIALING',
      trialAvailable: false,
    });

    const periodEnd = new Date(started.body.currentPeriodEnd).getTime();
    expect(periodEnd - Date.now()).toBeGreaterThan(6.9 * DAY);

    const again = await http
      .post('/v1/subscription/trial')
      .set('Authorization', bearer)
      .expect(409);
    expect(again.body.error.code).toBe('TRIAL_UNAVAILABLE');
  });

  it('falls back to the free plan when the trial ends', async () => {
    const { bearer, user } = await signIn();
    await http.post('/v1/subscription/trial').set('Authorization', bearer).expect(201);

    vi.useFakeTimers({ now: Date.now() + 8 * DAY, toFake: ['Date'] });
    try {
      expect(await container.subscriptions.current(user.id)).toMatchObject({
        planCode: 'FREE',
        status: 'FREE',
        trialAvailable: false,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels at period end and resumes', async () => {
    const { bearer } = await signIn();
    await http.post('/v1/subscription/trial').set('Authorization', bearer).expect(201);

    const canceled = await http
      .post('/v1/subscription/cancel')
      .set('Authorization', bearer)
      .expect(200);
    expect(canceled.body).toMatchObject({ planCode: 'PREMIUM', cancelAtPeriodEnd: true });

    const resumed = await http
      .post('/v1/subscription/resume')
      .set('Authorization', bearer)
      .expect(200);
    expect(resumed.body.cancelAtPeriodEnd).toBe(false);
  });

  it('cannot cancel without a subscription', async () => {
    const { bearer } = await signIn();
    await http.post('/v1/subscription/cancel').set('Authorization', bearer).expect(404);
  });
});

describe('limits', () => {
  it('blocks a quota on the free plan and lifts it on Premium', async () => {
    const { bearer, user } = await signIn();

    await expect(
      container.subscriptions.assertWithinQuota(user.id, 'budgets', 3),
    ).rejects.toMatchObject({
      code: 'PLAN_LIMIT_REACHED',
    });
    await expect(
      container.subscriptions.assertWithinQuota(user.id, 'budgets', 2),
    ).resolves.toBeUndefined();
    await expect(container.subscriptions.assertFeature(user.id, 'exports')).resolves.toBeUndefined();
    await expect(container.subscriptions.assertFeature(user.id, 'receiptScan')).rejects.toMatchObject({
      code: 'PLAN_LIMIT_REACHED',
    });

    await http.post('/v1/subscription/trial').set('Authorization', bearer).expect(201);

    await expect(
      container.subscriptions.assertWithinQuota(user.id, 'budgets', 500),
    ).resolves.toBeUndefined();
    await expect(
      container.subscriptions.assertFeature(user.id, 'receiptScan'),
    ).resolves.toBeUndefined();
  });
});
