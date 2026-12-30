import type { AuthMail } from '../src/modules/auth/mail.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { sha256 } from '../src/lib/crypto.js';
import { createBlocksService } from '../src/modules/blocks/blocks.service.js';
import { FakeSms, useTestApp } from './harness.js';

const phoneApp = useTestApp();
const passwordApp = useTestApp({}, { sms: new FakeSms(false) });
const emailCodes = new Map<string, string>();
const emailMail: AuthMail = {
  enabled: true,
  sendCode(email, code) {
    emailCodes.set(email, code);
    return Promise.resolve();
  },
  sendWaitlistConfirmation: () => Promise.resolve(),
};
const emailApp = useTestApp({}, { mail: emailMail });

beforeEach(async () => {
  emailCodes.clear();
  await phoneApp.db.waitlistEntry.deleteMany();
});

async function addWaitlistEntry(input: {
  position: number;
  phone: string;
  email?: string | null;
  governorate?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
}) {
  return phoneApp.db.waitlistEntry.create({
    data: {
      position: input.position,
      name: 'Waitlist Person',
      phone: input.phone,
      email: input.email ?? null,
      governorate: input.governorate ?? 'cairo',
      source: 'web',
      utmSource: input.utmSource ?? null,
      utmMedium: input.utmMedium ?? null,
      utmCampaign: input.utmCampaign ?? null,
      utmContent: input.utmContent ?? null,
    },
  });
}

describe('sign-up attribution', () => {
  it('cleans link tags, fills missing phone waitlist values and keeps first-sign-up attribution', async () => {
    const phone = '01011111111';
    await addWaitlistEntry({
      position: 1,
      phone: '+201011111111',
      governorate: 'cairo',
      utmSource: 'waitlist source',
      utmMedium: 'paid social',
      utmCampaign: 'winter',
      utmContent: 'banner',
    });
    await phoneApp.http.post('/v1/auth/otp/request').send({ phone }).expect(200);
    const code = phoneApp.sms.lastCode(`+2${phone}`);
    const created = await phoneApp.http
      .post('/v1/auth/otp/verify')
      .set('X-Forwarded-For', '8.8.8.8')
      .send({
        phone,
        code,
        attribution: {
          utmSource: `  Link\u0000${'A'.repeat(120)}  `,
          utmCampaign: '  Direct Campaign  ',
          referrer: 'https://WWW.Example.com/a/path?source=share',
          client: 'web',
        },
      })
      .expect(200);
    const user = await phoneApp.db.user.findUniqueOrThrow({ where: { id: created.body.user.id } });
    expect(user).toMatchObject({
      governorate: 'cairo',
      utmSource: `link${'a'.repeat(96)}`,
      utmMedium: 'paid social',
      utmCampaign: 'direct campaign',
      utmContent: 'banner',
      referrer: 'www.example.com',
      signupClient: 'web',
    });
    expect(created.body.user.governorate).toBe('cairo');
    expect(
      await phoneApp.db.session.findUniqueOrThrow({
        where: { tokenHash: sha256(created.body.refreshToken) },
      }),
    ).toMatchObject({ ip: '8.8.8.8' });

    await phoneApp.db.otpChallenge.deleteMany();
    await phoneApp.http.post('/v1/auth/otp/request').send({ phone }).expect(200);
    const secondCode = phoneApp.sms.lastCode(`+2${phone}`);
    const second = await phoneApp.http
      .post('/v1/auth/otp/verify')
      .send({
        phone,
        code: secondCode,
        attribution: { utmSource: 'changed', utmMedium: 'other', client: 'ios' },
      })
      .expect(200);
    expect(second.body.isNewUser).toBe(false);
    expect(
      await phoneApp.db.user.findUniqueOrThrow({ where: { id: created.body.user.id } }),
    ).toMatchObject({
      utmSource: `link${'a'.repeat(96)}`,
      utmMedium: 'paid social',
      signupClient: 'web',
    });

    const refreshed = await phoneApp.http
      .post('/v1/auth/refresh')
      .set('X-Forwarded-For', '1.1.1.1')
      .send({ refreshToken: second.body.refreshToken })
      .expect(200);
    const rotated = await phoneApp.db.session.findUniqueOrThrow({
      where: { tokenHash: sha256(refreshed.body.refreshToken) },
    });
    expect(rotated.ip).toBe('1.1.1.1');
  });

  it('uses an email waitlist match for Google sign-up and leaves direct link values ahead of it', async () => {
    await addWaitlistEntry({
      position: 1,
      phone: '+201099999999',
      email: 'source@example.com',
      governorate: 'giza',
      utmSource: 'offline source',
      utmMedium: 'email',
      utmCampaign: 'founders',
      utmContent: 'founder-card',
    });
    const idToken = 'google-attribution-token-123456';
    phoneApp.google.identities.set(idToken, {
      subject: 'google-attribution-subject',
      email: 'source@example.com',
      emailVerified: true,
      name: 'Google Person',
    });

    const response = await phoneApp.http
      .post('/v1/auth/google')
      .send({
        idToken,
        attribution: {
          utmSource: '  instagram  ',
          utmContent: '  video  ',
          referrer: 'social.example/path/deeper',
          client: 'android',
        },
      })
      .expect(200);
    expect(
      await phoneApp.db.user.findUniqueOrThrow({ where: { id: response.body.user.id } }),
    ).toMatchObject({
      governorate: 'giza',
      utmSource: 'instagram',
      utmMedium: 'email',
      utmCampaign: 'founders',
      utmContent: 'video',
      referrer: 'social.example',
      signupClient: 'android',
    });

    const oldToken = 'google-old-attribution-body-token';
    phoneApp.google.identities.set(oldToken, {
      subject: 'google-old-attribution-body',
      email: 'old-google@example.com',
      emailVerified: true,
      name: 'Old Client',
    });
    const oldClient = await phoneApp.http
      .post('/v1/auth/google')
      .send({ idToken: oldToken })
      .expect(200);
    expect(oldClient.body.user.governorate).toBeNull();
    expect(
      await phoneApp.db.user.findUniqueOrThrow({ where: { id: oldClient.body.user.id } }),
    ).toMatchObject({
      utmSource: null,
      referrer: null,
      signupClient: null,
    });
  });

  it('accepts attribution on email verification and keeps old clients without attribution working', async () => {
    await emailApp.http
      .post('/v1/auth/email/request')
      .send({ email: 'mail@example.com' })
      .expect(200);
    const response = await emailApp.http
      .post('/v1/auth/email/verify')
      .send({
        email: 'mail@example.com',
        code: emailCodes.get('mail@example.com'),
        attribution: {
          utmSource: 'newsletter',
          referrer: 'https://mail.example/newsletter',
          client: 'ios',
        },
      })
      .expect(200);
    expect(
      await emailApp.db.user.findUniqueOrThrow({ where: { id: response.body.user.id } }),
    ).toMatchObject({
      governorate: null,
      utmSource: 'newsletter',
      referrer: 'mail.example',
      signupClient: 'ios',
    });

    const admin = await emailApp.db.user.create({
      data: { phone: '+201011100001', role: 'ADMIN' },
    });
    const blocks = createBlocksService({ db: emailApp.db });
    const blockedEmail = 'blocked-mail@example.com';
    await emailApp.http.post('/v1/auth/email/request').send({ email: blockedEmail }).expect(200);
    const blockedCode = emailCodes.get(blockedEmail);
    await blocks.create(admin.id, '9.9.9.9', {
      kind: 'EMAIL',
      value: blockedEmail,
      reason: 'test',
    });
    const blockedVerify = await emailApp.http
      .post('/v1/auth/email/verify')
      .send({
        email: blockedEmail,
        code: blockedCode,
      })
      .expect(403);
    expect(blockedVerify.body.error.code).toBe('BLOCKED');
    const blockedRequest = await emailApp.http
      .post('/v1/auth/email/request')
      .send({ email: blockedEmail })
      .expect(403);
    expect(blockedRequest.body.error.code).toBe('BLOCKED');

    await emailApp.http
      .post('/v1/auth/email/request')
      .send({ email: 'old-mail@example.com' })
      .expect(200);
    const oldEmailClient = await emailApp.http
      .post('/v1/auth/email/verify')
      .send({
        email: 'old-mail@example.com',
        code: emailCodes.get('old-mail@example.com'),
      })
      .expect(200);
    expect(oldEmailClient.body.user.governorate).toBeNull();

    const phone = '01022222222';
    await phoneApp.http.post('/v1/auth/otp/request').send({ phone }).expect(200);
    const oldCode = phoneApp.sms.lastCode(`+2${phone}`);
    const oldClient = await phoneApp.http
      .post('/v1/auth/otp/verify')
      .send({ phone, code: oldCode })
      .expect(200);
    expect(oldClient.body.user.governorate).toBeNull();
    expect(
      await phoneApp.db.user.findUniqueOrThrow({ where: { id: oldClient.body.user.id } }),
    ).toMatchObject({
      utmSource: null,
      utmMedium: null,
      referrer: null,
      signupClient: null,
    });
  });

  it('accepts password registration attribution and copies a same-email waitlist governorate', async () => {
    await addWaitlistEntry({
      position: 1,
      phone: '+201088888888',
      email: 'password@example.com',
      governorate: 'alexandria',
      utmSource: 'waitlist',
      utmMedium: 'partner',
    });
    const response = await passwordApp.http
      .post('/v1/auth/password/register')
      .send({
        phone: '01033333333',
        email: 'password@example.com',
        password: 'Correct Horse Battery Staple!',
        attribution: { utmCampaign: '  launch  ', client: 'web' },
      })
      .expect(200);
    expect(
      await passwordApp.db.user.findUniqueOrThrow({ where: { id: response.body.user.id } }),
    ).toMatchObject({
      governorate: 'alexandria',
      utmSource: 'waitlist',
      utmMedium: 'partner',
      utmCampaign: 'launch',
      signupClient: 'web',
    });

    const oldClient = await passwordApp.http
      .post('/v1/auth/password/register')
      .send({
        phone: '01033333334',
        email: 'password-old@example.com',
        password: 'Correct Horse Battery Staple!',
      })
      .expect(200);
    expect(oldClient.body.user.governorate).toBeNull();
    expect(
      await passwordApp.db.user.findUniqueOrThrow({ where: { id: oldClient.body.user.id } }),
    ).toMatchObject({
      utmSource: null,
      referrer: null,
      signupClient: null,
    });
  });

  it('accepts old onboarding bodies and supports setting and clearing governorate in profile updates', async () => {
    const session = await phoneApp.signIn('01044444444');
    const oldClient = await phoneApp.http
      .post('/v1/me/onboarding')
      .set('Authorization', session.bearer)
      .send({ name: 'Profile User', currency: 'EGP', salaryDay: null })
      .expect(200);
    expect(oldClient.body.user.governorate).toBeNull();
    const set = await phoneApp.http
      .patch('/v1/me')
      .set('Authorization', session.bearer)
      .send({ governorate: 'cairo' })
      .expect(200);
    expect(set.body.user.governorate).toBe('cairo');
    const cleared = await phoneApp.http
      .patch('/v1/me')
      .set('Authorization', session.bearer)
      .send({ governorate: null })
      .expect(200);
    expect(cleared.body.user.governorate).toBeNull();
  });
});
