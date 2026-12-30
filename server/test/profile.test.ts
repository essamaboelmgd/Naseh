import { describe, expect, it } from 'vitest';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

describe('profile', () => {
  it('returns the user with the free plan by default', async () => {
    const { bearer } = await signIn();
    const response = await http.get('/v1/me').set('Authorization', bearer).expect(200);
    expect(response.body.subscription).toMatchObject({
      planCode: 'FREE',
      status: 'FREE',
      trialAvailable: true,
      limits: {
        budgets: null,
        goals: null,
        bankSenders: null,
        familyMembers: null,
        aiQuestionsPerMonth: 0,
        exports: true,
      },
    });
  });

  it('completes onboarding', async () => {
    const { bearer } = await signIn();
    const response = await http
      .post('/v1/me/onboarding')
      .set('Authorization', bearer)
      .send({ name: 'منى', currency: 'EGP', salaryDay: 25 })
      .expect(200);
    expect(response.body.user).toMatchObject({ name: 'منى', salaryDay: 25, onboarded: true });
  });

  it('validates profile changes', async () => {
    const { bearer } = await signIn();
    const response = await http
      .patch('/v1/me')
      .set('Authorization', bearer)
      .send({ salaryDay: 40 })
      .expect(400);
    expect(response.body.error.details.issues[0].path).toBe('salaryDay');
  });

  it('updates only the fields that were sent', async () => {
    const { bearer } = await signIn();
    await http.patch('/v1/me').set('Authorization', bearer).send({ name: 'Karim' }).expect(200);
    const response = await http
      .patch('/v1/me')
      .set('Authorization', bearer)
      .send({ locale: 'en' })
      .expect(200);
    expect(response.body.user).toMatchObject({ name: 'Karim', locale: 'en' });
  });
});
