import { beforeEach, describe, expect, it } from 'vitest';
import type { AuthMail } from '../src/modules/auth/mail.js';
import { useTestApp } from './harness.js';

const confirmations: { email: string; position: number; founder: boolean }[] = [];
const mail: AuthMail = {
  enabled: true,
  sendCode: () => Promise.resolve(),
  sendWaitlistConfirmation(email, details) {
    confirmations.push({ email, ...details });
    return Promise.reject(new Error('mailbox is full'));
  },
};
const open = useTestApp({}, { mail });
const closed = useTestApp({ WAITLIST_MODE: 'true' });

beforeEach(async () => {
  confirmations.length = 0;
  await open.db.$executeRawUnsafe('TRUNCATE "WaitlistEntry", "VisitCount" CASCADE');
});

const joinBody = {
  name: 'منى',
  phone: '01012345678',
  email: 'mona@example.com',
  governorate: 'cairo',
  source: 'web',
};
const joinAs = (index: number) => ({
  ...joinBody,
  name: `شخص ${String(index)}`,
  phone: `0111234567${String(index)}`,
  email: `person${String(index)}@example.com`,
});

describe('launch status', () => {
  it('reports waitlist off by default', async () => {
    const response = await open.http.get('/v1/public/launch').expect(200);
    expect(response.body).toMatchObject({ waitlist: false, founderOffer: false });
  });

  it('reports waitlist on when WAITLIST_MODE is set', async () => {
    const response = await closed.http.get('/v1/public/launch').expect(200);
    expect(response.body).toMatchObject({ waitlist: true, founderOffer: true });
  });

  it('closes the founder offer after place 500', async () => {
    await open.db.waitlistEntry.create({ data: { ...joinBody, position: 499 } });
    const last = await open.http.post('/v1/waitlist').send(joinAs(1)).expect(201);
    expect(last.body).toEqual({ position: 500, founder: true, alreadyJoined: false });
    const status = await closed.http.get('/v1/public/launch').expect(200);
    expect(status.body.founderOffer).toBe(false);
    const late = await open.http.post('/v1/waitlist').send(joinAs(2)).expect(201);
    expect(late.body).toEqual({ position: 501, founder: false, alreadyJoined: false });
  });
});

describe('joining the waitlist', () => {
  it('returns the position, in order of joining', async () => {
    const first = await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    const second = await open.http
      .post('/v1/waitlist')
      .send({ ...joinAs(1), email: ' A@Example.com ', governorate: 'giza' })
      .expect(201);
    expect(first.body).toEqual({ position: 1, founder: true, alreadyJoined: false });
    expect(second.body.position).toBe(2);
    const stored = await open.db.waitlistEntry.findUniqueOrThrow({ where: { position: 2 } });
    expect(stored).toMatchObject({ email: 'a@example.com', governorate: 'giza', utmSource: null });
  });

  it('tells a repeated number or email that it is already on the list', async () => {
    await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    const samePhone = await open.http
      .post('/v1/waitlist')
      .send({ ...joinAs(1), phone: '+20 101 234 5678' })
      .expect(201);
    const sameEmail = await open.http
      .post('/v1/waitlist')
      .send({ ...joinAs(2), email: 'MONA@example.com' })
      .expect(201);
    const repeated = { position: 1, founder: true, alreadyJoined: true };
    expect(samePhone.body).toEqual(repeated);
    expect(sameEmail.body).toEqual(repeated);
    expect(await open.db.waitlistEntry.count()).toBe(1);
    expect((await open.db.waitlistEntry.findFirstOrThrow()).name).toBe('منى');
  });

  it('gives simultaneous joins different positions and one place per person', async () => {
    const bodies = [1, 2, 3, 4, 5].flatMap((index) => [joinAs(index), joinAs(index)]);
    await Promise.all(bodies.map((body) => open.http.post('/v1/waitlist').send(body).expect(201)));
    const rows = await open.db.waitlistEntry.findMany({ orderBy: { position: 'asc' } });
    expect(rows.map((row) => row.position)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps campaign tags, tidied, and never rejects a bad one', async () => {
    await open.http
      .post('/v1/waitlist')
      .send({
        ...joinBody,
        utmSource: ' TikTok ',
        utmMedium: '',
        utmCampaign: 'v1\u0000',
        utmContent: 'x'.repeat(500),
      })
      .expect(201);
    const stored = await open.db.waitlistEntry.findFirstOrThrow();
    expect(stored).toMatchObject({ utmSource: 'tiktok', utmMedium: null, utmCampaign: 'v1' });
    expect(stored.utmContent).toHaveLength(100);
  });

  it('emails a new person once, and a failed email does not lose the place', async () => {
    await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    expect(confirmations).toEqual([
      { email: 'mona@example.com', position: 1, founder: true, alreadyJoined: false },
    ]);
  });

  it.each(['+966512345678', '01312345678', '0221234567', '0101234567', '010123456789'])(
    'refuses %s, which is not an Egyptian mobile',
    async (phone) => {
      const response = await open.http
        .post('/v1/waitlist')
        .send({ ...joinBody, phone })
        .expect(400);
      expect(response.body.error.details.field).toBe('phone');
    },
  );

  it('needs an email and a known governorate, and refuses form bots', async () => {
    for (const change of [
      { email: undefined },
      { email: '' },
      { governorate: undefined },
      { governorate: 'abroad' },
      { website: 'https://spam.example' },
    ]) {
      await open.http
        .post('/v1/waitlist')
        .send({ ...joinBody, ...change })
        .expect(400);
    }
    expect(await open.db.waitlistEntry.count()).toBe(0);
  });

  it('rejects bad input', async () => {
    const invalidPhone = await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, phone: '12345678' })
      .expect(400);
    expect(invalidPhone.body.error.code).toBe('VALIDATION_FAILED');
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, name: ' ' })
      .expect(400);
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, email: 'nope' })
      .expect(400);
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, source: 'sms' })
      .expect(400);
    expect(await open.db.waitlistEntry.count()).toBe(0);
  });
});

describe('waitlist mode sign-in', () => {
  it('refuses new phones with WAITLIST_ONLY', async () => {
    const response = await closed.http
      .post('/v1/auth/otp/request')
      .send({ phone: '01077777777' })
      .expect(403);
    expect(response.body.error.code).toBe('WAITLIST_ONLY');
    expect(response.body.error.message).toContain('قايمة الانتظار');
    expect(closed.sms.sent).toHaveLength(0);
    await closed.http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01077777777', code: '123456' })
      .expect(403);
    await closed.http
      .post('/v1/auth/password/register')
      .send({ phone: '01077777777', email: 'new@example.com', password: 'a-long-password-1' })
      .expect(403);
    expect(await closed.db.user.count()).toBe(0);
  });

  it('still lets existing users sign in', async () => {
    await closed.db.user.create({
      data: { phone: '+201088888888', phoneVerifiedAt: new Date() },
    });
    await closed.http.post('/v1/auth/otp/request').send({ phone: '01088888888' }).expect(200);
    const verified = await closed.http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01088888888', code: closed.sms.lastCode('+201088888888') })
      .expect(200);
    expect(verified.body.isNewUser).toBe(false);
  });

  it('opens sign-up for everyone when the mode is off', async () => {
    await open.http.post('/v1/auth/otp/request').send({ phone: '01077777777' }).expect(200);
    const verified = await open.http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01077777777', code: open.sms.lastCode('+201077777777') })
      .expect(200);
    expect(verified.body.isNewUser).toBe(true);
  });
});

describe('admin waitlist', () => {
  it('is closed to anonymous callers and regular users', async () => {
    await open.http.get('/v1/admin/waitlist').expect(401);
    const user = await open.signIn('01011111111');
    await open.http.get('/v1/admin/waitlist').set('Authorization', user.bearer).expect(403);
  });

  it('lists entries newest first with the total', async () => {
    const admin = await open.signInAsAdmin();
    for (const [index, phone] of ['01012345678', '01112345678', '01212345678'].entries()) {
      await open.http
        .post('/v1/waitlist')
        .send({ ...joinAs(index + 1), phone })
        .expect(201);
    }
    const response = await open.http
      .get('/v1/admin/waitlist?pageSize=2')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    expect(response.body.items.map((item: { name: string }) => item.name)).toEqual([
      'شخص 3',
      'شخص 2',
    ]);
    expect(response.body.items[0]).toMatchObject({ phone: '+201212345678', source: 'web' });
  });

  it('counts visits and sign-ups per campaign', async () => {
    const admin = await open.signInAsAdmin();
    const visit = (body: object) => open.http.post('/v1/public/visit').send(body).expect(204);
    await Promise.all([1, 2, 3].map(() => visit({ utmSource: 'TikTok', utmCampaign: 'v1' })));
    await visit({});
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, utmSource: 'tiktok', utmCampaign: 'v1' })
      .expect(201);
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinAs(1), source: 'mobile' })
      .expect(201);
    const response = await open.http
      .get('/v1/admin/waitlist/summary')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body).toMatchObject({ visits: 4, joined: 2 });
    expect(response.body.sources).toEqual(
      expect.arrayContaining([
        { channel: 'web', source: 'tiktok', campaign: 'v1', visits: 3, joined: 1 },
        { channel: 'web', source: null, campaign: null, visits: 1, joined: 0 },
        { channel: 'mobile', source: null, campaign: null, visits: 0, joined: 1 },
      ]),
    );
  });

  it('deletes a person on request, keeping the other positions', async () => {
    const admin = await open.signInAsAdmin();
    for (const index of [1, 2, 3])
      await open.http.post('/v1/waitlist').send(joinAs(index)).expect(201);
    const second = await open.db.waitlistEntry.findUniqueOrThrow({ where: { position: 2 } });
    const remove = () =>
      open.http.delete(`/v1/admin/waitlist/${second.id}`).set('Authorization', admin.bearer);
    await remove().expect(204);
    await remove().expect(404);
    const rows = await open.db.waitlistEntry.findMany({ orderBy: { position: 'asc' } });
    expect(rows.map((row) => row.position)).toEqual([1, 3]);
    const user = await open.signIn('01011111111');
    await open.http
      .delete(`/v1/admin/waitlist/${second.id}`)
      .set('Authorization', user.bearer)
      .expect(403);
  });
});
