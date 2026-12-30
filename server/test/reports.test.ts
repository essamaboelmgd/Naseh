import express from 'express';
import supertest from 'supertest';
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { beforeEach, describe, expect, it } from 'vitest';
import { errorHandler } from '../src/lib/http/error-handler.js';
import { mountEndpoints } from '../src/lib/http/mount.js';
import { parseDateKey } from '../src/lib/period.js';
import { createAuthGuards } from '../src/middleware/authenticate.js';
import { reportsEndpoints } from '../src/modules/reports/reports.routes.js';
import { createReportsService } from '../src/modules/reports/reports.service.js';
import { useTestApp } from './harness.js';

const { db, container, signIn, signInAsAdmin } = useTestApp();
const reports = createReportsService({ db });
const app = express();
const registry = new OpenAPIRegistry();
const guards = {
  ...createAuthGuards(db, container.tokens),
  financialRequests: container.financialRequests,
  currencyWrite: container.currencyWrite,
};

app.use(express.json());
app.use('/v1/admin', mountEndpoints(registry, '/v1/admin', reportsEndpoints(reports), guards));
app.use(errorHandler(container.logger));
const http = supertest(app);

beforeEach(async () => {
  await db.ledgerEntry.deleteMany();
  await db.subscriptionOrder.deleteMany();
  await db.waitlistEntry.deleteMany();
  await db.visitCount.deleteMany();
});

async function createOrder(input: {
  userId: string;
  amount: number;
  reviewedAt: Date;
  refundedAt?: Date;
  method?: string;
  createdAt?: Date;
}) {
  return db.subscriptionOrder.create({
    data: {
      userId: input.userId,
      planCode: 'PREMIUM',
      term: 'MONTH',
      days: 30,
      listPrice: input.amount,
      amount: input.amount,
      status: input.refundedAt ? 'REFUNDED' : 'APPROVED',
      source: 'USER',
      method: input.method ?? 'Bank transfer',
      reviewedAt: input.reviewedAt,
      refundedAt: input.refundedAt,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
  });
}

async function createRecordedUser(phone: string, createdAt: Date) {
  const user = await signIn(phone);
  await db.user.update({ where: { id: user.user.id }, data: { createdAt } });
  const account = await db.account.create({
    data: { userId: user.user.id, name: 'Wallet', kind: 'WALLET' },
  });
  return { user, account };
}

describe('finance, marketing and analytics reports', () => {
  it('uses Cairo midnights and counts a later refund in its refund month', async () => {
    const admin = await signInAsAdmin();
    const user = await signIn('01022222222');
    const mayStart = parseDateKey('2026-05-31');
    const juneStart = parseDateKey('2026-06-01');

    await createOrder({
      userId: user.user.id,
      amount: 1_000,
      reviewedAt: new Date(mayStart.getTime() - 1),
    });
    await createOrder({
      userId: user.user.id,
      amount: 2_000,
      reviewedAt: mayStart,
      refundedAt: juneStart,
    });

    const may = await http
      .get('/v1/admin/finance?from=2026-05-31&to=2026-05-31')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(may.body).toMatchObject({
      revenue: 2_000,
      refunds: 0,
      net: 2_000,
      available: 1_000,
      series: [{ date: '2026-05-31', revenue: 2_000, refunds: 0 }],
    });

    const june = await http
      .get('/v1/admin/finance?from=2026-06-01&to=2026-06-01')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(june.body).toMatchObject({
      revenue: 0,
      refunds: 2_000,
      net: -2_000,
      series: [{ date: '2026-06-01', revenue: 0, refunds: 2_000 }],
    });
  });

  it('groups campaign attribution and excludes admin and demo people while retaining their orders', async () => {
    const admin = await signInAsAdmin();
    const start = parseDateKey('2026-06-01');
    const regular = await signIn('01033333333');
    await db.user.update({
      where: { id: regular.user.id },
      data: {
        createdAt: start,
        utmSource: 'meta',
        utmCampaign: 'summer',
        signupClient: 'android',
      },
    });
    await createOrder({ userId: regular.user.id, amount: 1_000, reviewedAt: start });

    const demo = await signIn('01044444444');
    await db.user.update({
      where: { id: demo.user.id },
      data: {
        createdAt: start,
        demoExpiresAt: new Date('2027-01-01T00:00:00Z'),
        utmSource: 'meta',
        utmCampaign: 'summer',
      },
    });
    await createOrder({ userId: demo.user.id, amount: 700, reviewedAt: start });

    await db.user.update({
      where: { id: admin.user.id },
      data: { createdAt: start, utmSource: 'meta', utmCampaign: 'summer' },
    });
    await createOrder({ userId: admin.user.id, amount: 500, reviewedAt: start });

    await db.waitlistEntry.create({
      data: {
        position: 1,
        name: 'Campaign person',
        phone: '+201055500001',
        source: 'web',
        utmSource: 'meta',
        utmCampaign: 'summer',
        createdAt: start,
      },
    });
    await db.visitCount.create({
      data: {
        day: new Date('2026-06-01T00:00:00.000Z'),
        source: 'meta',
        campaign: 'summer',
        count: 10,
      },
    });
    await db.ledgerEntry.create({
      data: {
        kind: 'AD_SPEND',
        amount: 5_000n,
        day: new Date('2026-06-01T00:00:00.000Z'),
        utmSource: 'meta',
        utmCampaign: 'summer',
        impressions: 100,
        clicks: 5,
      },
    });

    const report = await http
      .get('/v1/admin/marketing?from=2026-06-01&to=2026-06-01&groupBy=campaign')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(report.body.rows).toHaveLength(1);
    expect(report.body.rows[0]).toMatchObject({
      source: 'meta',
      campaign: 'summer',
      visits: 10,
      joins: 1,
      accounts: 1,
      payers: 1,
      newPayers: 1,
      revenue: 1_000,
      spend: 5_000,
      conversion: 0.1,
      cac: 5_000,
      roas: 0.2,
      ctr: 0.05,
      cpc: 1_000,
      cpm: 50_000,
    });

    const analytics = await http
      .get('/v1/admin/analytics?from=2026-06-01&to=2026-06-01')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(analytics.body.kpis.newAccounts.value).toBe(1);
    expect(analytics.body.kpis.paidAccounts.value).toBe(1);
    expect(analytics.body.governorates).toEqual([{ governorate: null, users: 1 }]);
    expect(analytics.body.sources).toEqual([{ source: 'meta', users: 1 }]);
    expect(analytics.body.clients).toEqual([{ client: 'android', users: 1 }]);
  });

  it('returns full empty days, null ratios for zero divisors, and rejects ranges over 366 days', async () => {
    const admin = await signInAsAdmin();
    const finance = await http
      .get('/v1/admin/finance?from=2026-12-01&to=2026-12-02')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(finance.body.revenue).toBe(0);
    expect(finance.body.series).toEqual([
      {
        date: '2026-12-01',
        revenue: 0,
        refunds: 0,
        expenses: 0,
        adSpend: 0,
        distributed: 0,
        net: 0,
      },
      {
        date: '2026-12-02',
        revenue: 0,
        refunds: 0,
        expenses: 0,
        adSpend: 0,
        distributed: 0,
        net: 0,
      },
    ]);

    const marketing = await http
      .get('/v1/admin/marketing?from=2026-12-01&to=2026-12-02')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(marketing.body.rows).toEqual([]);
    expect(marketing.body.totals).toMatchObject({
      conversion: null,
      cac: null,
      roas: null,
      ctr: null,
      cpc: null,
      cpm: null,
    });

    const analytics = await http
      .get('/v1/admin/analytics?from=2026-12-01&to=2026-12-02')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(analytics.body.daily).toEqual([
      { date: '2026-12-01', signups: 0, recorders: 0, transactions: 0 },
      { date: '2026-12-02', signups: 0, recorders: 0, transactions: 0 },
    ]);
    expect(analytics.body.kpis.activationRate).toEqual({ value: null, previous: null });

    for (const route of ['finance', 'marketing', 'analytics']) {
      const response = await http
        .get(`/v1/admin/${route}?from=2025-01-01&to=2026-01-02`)
        .set('Authorization', admin.bearer)
        .expect(400);
      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    }
  });

  it('keeps report arithmetic in BigInt when the net cannot fit a safe JSON integer', async () => {
    const admin = await signInAsAdmin();
    await db.ledgerEntry.createMany({
      data: [
        {
          kind: 'EXPENSE',
          amount: 5_000_000_000_000_000n,
          day: new Date('2026-06-01T00:00:00.000Z'),
        },
        {
          kind: 'AD_SPEND',
          amount: 5_000_000_000_000_000n,
          day: new Date('2026-06-01T00:00:00.000Z'),
        },
      ],
    });

    const response = await http
      .get('/v1/admin/finance?from=2026-06-01&to=2026-06-01')
      .set('Authorization', admin.bearer)
      .expect(500);
    expect(response.body.error.code).toBe('INTERNAL');
  });

  it('counts what was typed in on the Cairo day, whatever date the money moved', async () => {
    const admin = await signInAsAdmin();
    const dayStart = parseDateKey('2026-06-01');
    const { user, account } = await createRecordedUser('01055555555', dayStart);
    await db.transaction.createMany({
      data: [
        {
          userId: user.user.id,
          type: 'EXPENSE',
          accountId: account.id,
          amount: 1_000n,
          occurredAt: dayStart,
          createdAt: new Date(dayStart.getTime() - 1),
        },
        {
          userId: user.user.id,
          type: 'EXPENSE',
          accountId: account.id,
          amount: 2_000n,
          occurredAt: new Date(dayStart.getTime() - 1),
          createdAt: dayStart,
        },
      ],
    });

    const response = await http
      .get('/v1/admin/analytics?from=2026-06-01&to=2026-06-01')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body.daily).toEqual([
      { date: '2026-06-01', signups: 1, recorders: 1, transactions: 1 },
    ]);
    expect(response.body.kpis).toMatchObject({
      newAccounts: { value: 1, previous: 0 },
      recordedAccounts: { value: 1, previous: 0 },
      activationRate: { value: 1, previous: null },
    });
    expect(response.body.funnel).toMatchObject({ created: 1, addedAccount: 1, recorded: 1 });
  });
});
