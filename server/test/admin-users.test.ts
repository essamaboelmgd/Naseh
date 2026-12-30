import { describe, expect, it } from 'vitest';
import { addLocalDays, parseDateKey } from '../src/lib/period.js';
import { useTestApp } from './harness.js';

const { http, db, signIn, signInAsAdmin } = useTestApp();

describe('admin user records', () => {
  it('filters users by governorate, source, and inclusive Cairo calendar days', async () => {
    const matching = await signIn('01044444441');
    const outside = await signIn('01044444442');
    const after = await signIn('01044444447');
    const admin = await signInAsAdmin();
    const dayStart = parseDateKey('2026-12-28');

    await db.user.update({
      where: { id: matching.user.id },
      data: {
        createdAt: new Date(dayStart.getTime() + 60 * 60 * 1000),
        governorate: 'cairo',
        utmSource: 'instagram',
      },
    });
    await db.user.update({
      where: { id: outside.user.id },
      data: {
        createdAt: new Date(dayStart.getTime() - 1),
        governorate: 'cairo',
        utmSource: 'instagram',
      },
    });
    await db.user.update({
      where: { id: after.user.id },
      data: {
        createdAt: addLocalDays(dayStart, 1),
        governorate: 'cairo',
        utmSource: 'instagram',
      },
    });

    const response = await http
      .get('/v1/admin/users?governorate=cairo&source=instagram&from=2026-12-28&to=2026-12-28')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0]).toMatchObject({
      id: matching.user.id,
      governorate: 'cairo',
      utmSource: 'instagram',
    });

    await http
      .get('/v1/admin/users?from=2026-12-29&to=2026-12-28')
      .set('Authorization', admin.bearer)
      .expect(400);
  });

  it('returns user history and attribution without secret fields', async () => {
    const member = await signIn('01044444443');
    const admin = await signInAsAdmin();
    const email = 'Detail@Example.test';
    const verifiedAt = new Date('2026-12-20T10:00:00.000Z');

    await db.user.update({
      where: { id: member.user.id },
      data: {
        email,
        emailVerifiedAt: verifiedAt,
        passwordHash: 'password-hash-secret',
        totpSecret: 'totp-secret',
        totpRecoveryHashes: ['recovery-secret'],
        governorate: 'giza',
        utmSource: 'meta',
        utmMedium: 'paid-social',
        utmCampaign: 'launch',
        utmContent: 'video-a',
        referrer: 'example.com',
        signupClient: 'android',
      },
    });
    const currentWaitlist = await db.waitlistEntry.aggregate({ _max: { position: true } });
    const waitlistPosition = (currentWaitlist._max.position ?? 0) + 1;
    await db.waitlistEntry.create({
      data: {
        position: waitlistPosition,
        name: 'Waitlist name',
        phone: '+201099988877',
        email: email.toLowerCase(),
        governorate: 'giza',
        source: 'web',
      },
    });
    await db.subscriptionOrder.create({
      data: {
        userId: member.user.id,
        planCode: 'PREMIUM',
        term: 'MONTH',
        days: 30,
        listPrice: 15_000,
        amount: 12_000,
        status: 'APPROVED',
        source: 'USER',
        reviewedAt: verifiedAt,
      },
    });
    await db.subscriptionOrder.create({
      data: {
        userId: member.user.id,
        planCode: 'PREMIUM',
        term: 'MONTH',
        days: 30,
        listPrice: 15_000,
        amount: 15_000,
        status: 'PENDING',
        source: 'USER',
      },
    });
    const promo = await db.promoCode.create({
      data: { code: 'DETAIL-GIFT', kind: 'SIGNUP_GIFT', planCode: 'PREMIUM', days: 30 },
    });
    await db.promoRedemption.create({ data: { promoCodeId: promo.id, userId: member.user.id } });
    const offer = await db.offer.create({
      data: {
        name: 'Founding offer',
        message: 'Welcome',
        audience: 'ALL_FREE',
        planCode: 'PREMIUM',
        days: 30,
        startsAt: new Date('2026-12-01T00:00:00.000Z'),
        endsAt: new Date('2027-01-01T00:00:00.000Z'),
      },
    });
    await db.offerClaim.create({ data: { offerId: offer.id, userId: member.user.id } });
    await db.assistantQuestion.create({
      data: { userId: member.user.id, message: 'Assistant question secret' },
    });

    const response = await http
      .get(`/v1/admin/users/${member.user.id}`)
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body).toMatchObject({
      attribution: {
        governorate: 'giza',
        utmSource: 'meta',
        utmMedium: 'paid-social',
        utmCampaign: 'launch',
        utmContent: 'video-a',
        referrer: 'example.com',
        signupClient: 'android',
      },
      emailVerified: true,
      phoneVerified: true,
      totalPaid: 12_000,
      waitlist: {
        position: waitlistPosition,
        email: email.toLowerCase(),
        phone: '+201099988877',
      },
      activity: {
        accounts: 0,
        transactions: 0,
        budgets: 0,
        goals: 0,
        debts: 0,
        recurring: 0,
        holdings: 0,
        lastRecordedAt: null,
      },
    });
    expect(response.body.orders).toHaveLength(2);
    expect(response.body.redemptions).toEqual([
      expect.objectContaining({ code: 'DETAIL-GIFT', kind: 'SIGNUP_GIFT' }),
    ]);
    expect(response.body.offerClaims).toEqual([
      expect.objectContaining({ name: 'Founding offer' }),
    ]);
    expect(response.body.sessions).toHaveLength(1);
    expect(response.body.sessions[0]).toMatchObject({
      userAgent: null,
      ip: '127.0.0.1',
      lastUsedAt: null,
      revoked: false,
    });

    const serialized = JSON.stringify(response.body);
    for (const secret of [
      'passwordHash',
      'password-hash-secret',
      'totpSecret',
      'totp-secret',
      'totpRecoveryHashes',
      'recovery-secret',
      'tokenHash',
      'Assistant question secret',
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it('returns read-only finance and audits at most once per admin and user per hour', async () => {
    const member = await signIn('01044444444');
    const admin = await signInAsAdmin();
    const account = await db.account.create({
      data: { userId: member.user.id, name: 'Cash', kind: 'CASH', openingBalance: 100_000n },
    });
    await db.transaction.create({
      data: {
        userId: member.user.id,
        accountId: account.id,
        type: 'EXPENSE',
        amount: 25_000n,
        occurredAt: new Date('2026-12-29T08:00:00.000Z'),
      },
    });
    await db.budget.create({
      data: { userId: member.user.id, name: 'Food', amount: 50_000n, period: 'MONTHLY' },
    });
    await db.goal.create({
      data: {
        userId: member.user.id,
        name: 'Emergency fund',
        icon: 'shield',
        tone: 'green',
        targetAmount: 100_000n,
      },
    });
    const person = await db.person.create({ data: { userId: member.user.id, name: 'Friend' } });
    await db.debt.create({
      data: {
        userId: member.user.id,
        personId: person.id,
        direction: 'LENT',
        amount: 20_000n,
        title: 'Loan',
        occurredAt: new Date('2026-12-29T07:00:00.000Z'),
      },
    });
    await db.recurringPayment.create({
      data: {
        userId: member.user.id,
        kind: 'BILL',
        name: 'Internet',
        amount: 10_000n,
        frequency: 'MONTHLY',
        nextDueDate: new Date('2027-01-05T00:00:00.000Z'),
        anchorDay: 5,
      },
    });
    await db.holding.create({
      data: { userId: member.user.id, kind: 'OTHER', name: 'Furniture', manualValue: 30_000n },
    });

    const url = `/v1/admin/users/${member.user.id}/finance`;
    const first = await http.get(url).set('Authorization', admin.bearer).expect(200);
    expect(first.body.accounts[0].balance).toBe(75_000);
    expect(first.body.transactions).toHaveLength(1);
    expect(first.body.transactions[0].amount).toBe(25_000);
    expect(first.body.budgets).toHaveLength(1);
    expect(first.body.goals).toHaveLength(1);
    expect(first.body.debts).toHaveLength(1);
    expect(first.body.recurring).toHaveLength(1);
    expect(first.body.holdings).toHaveLength(1);

    await http.get(url).set('Authorization', admin.bearer).expect(200);
    const auditWhere = {
      actorId: admin.user.id,
      targetUserId: member.user.id,
      action: 'user.viewFinance',
    } as const;
    expect(await db.auditLog.count({ where: auditWhere })).toBe(1);

    const audit = await db.auditLog.findFirstOrThrow({ where: auditWhere });
    await db.auditLog.update({
      where: { id: audit.id },
      data: { createdAt: new Date(Date.now() - 60 * 60 * 1000 - 1) },
    });
    await http.get(url).set('Authorization', admin.bearer).expect(200);
    expect(await db.auditLog.count({ where: auditWhere })).toBe(2);
  });

  it('keeps user finance behind admin access', async () => {
    const member = await signIn('01044444445');
    const regular = await signIn('01044444446');
    await http
      .get(`/v1/admin/users/${member.user.id}/finance`)
      .set('Authorization', regular.bearer)
      .expect(403);
  });
});
