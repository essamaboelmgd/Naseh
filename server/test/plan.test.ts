/* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/restrict-plus-operands -- response bodies are untyped JSON that each test asserts field by field */
import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  dateKey,
  localDate,
  periodContaining,
  previousPeriod,
  startOfToday,
} from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

type Finance = ReturnType<typeof finance>;

const MAX_SALARY_DAY = 28;
const PERIOD_AGE_DAYS = 4;

const inDays = (days: number) => dateKey(addLocalDays(startOfToday(), days));

/** A salary day that makes the current period start a few days ago, so "before today" exists. */
function salaryDayStartingDaysAgo(days: number) {
  for (let ago = days; ago < days + 10; ago += 1) {
    const { day } = localDate(addLocalDays(startOfToday(), -ago));
    if (day <= MAX_SALARY_DAY) return { salaryDay: day, ago };
  }
  throw new Error('No usable salary day');
}

async function setup() {
  const { bearer, user } = await signIn();
  const f = finance(http, bearer);
  const { salaryDay, ago } = salaryDayStartingDaysAgo(PERIOD_AGE_DAYS);
  await http.patch('/v1/me').set('Authorization', bearer).send({ salaryDay }).expect(200);
  const cash = await f.account({ openingBalance: 5_000_000 });
  const periodStart = addLocalDays(startOfToday(), -ago);
  const at = (hours: number) => new Date(periodStart.getTime() + hours * 3_600_000).toISOString();
  return { f, cash, bearer, userId: user.id, periodStart, at, salaryDay };
}

const plan = (f: Finance) =>
  f
    .auth(http.get('/v1/plan'))
    .expect(200)
    .then((r) => r.body);
const safe = (f: Finance) =>
  f
    .auth(http.get('/v1/safe-to-spend'))
    .expect(200)
    .then((r) => r.body);
const health = (f: Finance) =>
  f
    .auth(http.get('/v1/health-score'))
    .expect(200)
    .then((r) => r.body);

const bill = (f: Finance, body: Record<string, unknown> = {}) =>
  f
    .auth(http.post('/v1/recurring'))
    .send({
      kind: 'BILL',
      name: 'الإيجار',
      amount: 420_000,
      frequency: 'MONTHLY',
      nextDueDate: inDays(5),
      ...body,
    })
    .expect(201)
    .then((r) => r.body as { id: string });

const goal = (f: Finance, body: Record<string, unknown> = {}) =>
  f
    .auth(http.post('/v1/goals'))
    .send({ name: 'مصيف', targetAmount: 800_000, monthlyContribution: 240_000, ...body })
    .expect(201)
    .then((r) => r.body as { id: string });

describe('safe to spend', () => {
  it('has nothing to plan with for a new user and says so', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const body = await safe(f);
    expect(body).toMatchObject({
      status: 'NO_INCOME',
      availableToday: 0,
      dailyAllowance: 0,
      inputs: { expectedIncome: 0, incomeSource: 'NONE', pool: 0 },
    });
    expect(body.period.daysLeft).toBeGreaterThanOrEqual(1);
  });

  it('shares what is left after obligations and goals over the days left', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_200_000, 'salary', { occurredAt: at(1) });
    await bill(f);
    await goal(f);
    await f.expense(cash, 20_000, 'food', { occurredAt: at(30) });
    await f.expense(cash, 15_000, 'fun');

    const body = await safe(f);
    const daily = Math.floor((540_000 - 20_000) / body.period.daysLeft);
    expect(body.inputs).toMatchObject({
      expectedIncome: 1_200_000,
      incomeSource: 'RECEIVED',
      obligationsTotal: 420_000,
      obligationsUnpaid: 420_000,
      goalContributions: 240_000,
      pool: 540_000,
      spentThisPeriod: 35_000,
      remaining: 505_000,
      overspent: 0,
    });
    expect(body).toMatchObject({
      status: 'OK',
      spentToday: 15_000,
      dailyAllowance: daily,
      availableToday: daily - 15_000,
    });
  });

  it('does not count a paid obligation as everyday spending', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_200_000, 'salary', { occurredAt: at(1) });
    const rent = await bill(f, { accountId: cash });
    await f.expense(cash, 10_000, 'food');
    const before = await safe(f);

    await f
      .auth(http.post(`/v1/recurring/${rent.id}/pay`))
      .send({})
      .expect(201);
    const after = await safe(f);

    expect(after.inputs).toMatchObject({
      obligationsTotal: 420_000,
      obligationsUnpaid: 0,
      spentThisPeriod: 10_000,
    });
    expect(after.availableToday).toBe(before.availableToday);
    expect(await f.balance(cash)).toBe(5_000_000 + 1_200_000 - 10_000 - 420_000);
  });

  it('ignores skipped payments, finished installments, debt money, excluded and foreign spending', async () => {
    const { f, cash, at } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    await f.income(cash, 1_000_000, 'salary', { occurredAt: at(1) });
    const skipped = await bill(f, { name: 'ملغي' });
    await f
      .auth(http.post(`/v1/recurring/${skipped.id}/skip`))
      .send({})
      .expect(201);
    const person = await f.person();
    await f.debt(person, { accountId: cash, amount: 200_000 });
    await f.expense(cash, 99_000, 'food', { excludeFromStats: true });
    await f.expense(usd, 5_000, 'food');
    await f.expense(cash, 8_000, 'food');

    const body = await safe(f);
    expect(body.inputs).toMatchObject({
      obligationsTotal: 0,
      spentThisPeriod: 8_000,
      pool: 1_000_000,
    });
  });

  it('reserves each weekly payment that falls in the period and counts overdue ones once', async () => {
    const { f, at, cash } = await setup();
    await f.income(cash, 5_000_000, 'salary', { occurredAt: at(1) });
    await bill(f, { name: 'أسبوعي', amount: 10_000, frequency: 'WEEKLY', nextDueDate: inDays(1) });
    await bill(f, {
      name: 'متأخر',
      amount: 30_000,
      frequency: 'QUARTERLY',
      nextDueDate: inDays(-20),
    });
    const { daysLeft } = (await safe(f)).period;
    const weekly = Math.floor((daysLeft - 2) / 7) + 1;
    const body = await safe(f);
    expect(body.inputs.obligationsTotal).toBe(weekly * 10_000 + 30_000);
  });

  it('stops installments at the number still to pay', async () => {
    const { f, at, cash } = await setup();
    await f.income(cash, 5_000_000, 'salary', { occurredAt: at(1) });
    await bill(f, {
      kind: 'INSTALLMENT',
      name: 'قسط',
      amount: 50_000,
      frequency: 'WEEKLY',
      nextDueDate: inDays(0),
      totalInstallments: 2,
    });
    expect((await safe(f)).inputs.obligationsTotal).toBe(100_000);
  });

  it('floors at zero and reports how far over once the period budget is spent', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_000_000, 'salary', { occurredAt: at(1) });
    await bill(f, { amount: 900_000 });
    await f.expense(cash, 150_000, 'food', { occurredAt: at(30) });
    const body = await safe(f);
    expect(body).toMatchObject({ status: 'OVER', availableToday: 0, dailyAllowance: 0 });
    expect(body.inputs).toMatchObject({ pool: 100_000, remaining: -50_000, overspent: 50_000 });
  });

  it('marks today as used when only today is overspent', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 3_000_000, 'salary', { occurredAt: at(1) });
    const { period } = await safe(f);
    const daily = Math.floor(3_000_000 / period.daysLeft);
    await f.expense(cash, daily + 1, 'food');
    expect(await safe(f)).toMatchObject({ status: 'TODAY_USED', availableToday: 0 });
  });

  it('counts the next period start as the last day: at least one day left', async () => {
    const { f } = await setup();
    expect((await safe(f)).period.daysLeft).toBeGreaterThanOrEqual(1);
  });

  it('uses the expected income from the plan, or last period when nothing is set', async () => {
    const { f, cash, periodStart, userId } = await setup();
    const earlier = previousPeriod(
      periodContaining(new Date(), localDate(periodStart).day),
      localDate(periodStart).day,
    );
    await db.transaction.create({
      data: {
        userId,
        type: 'INCOME',
        accountId: cash,
        amount: 900_000n,
        occurredAt: new Date(earlier.start.getTime() + 3_600_000),
      },
    });
    expect((await safe(f)).inputs).toMatchObject({
      expectedIncome: 900_000,
      incomeSource: 'PREVIOUS_PERIOD',
    });

    await f.auth(http.patch('/v1/plan')).send({ expectedIncome: 1_500_000 }).expect(200);
    expect((await safe(f)).inputs).toMatchObject({
      expectedIncome: 1_500_000,
      incomeSource: 'PLAN',
    });
  });
});

describe('plan', () => {
  it('breaks the period down and builds the timeline', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_200_000, 'salary', { occurredAt: at(1), title: 'المرتب' });
    const rent = await bill(f);
    await bill(f, { name: 'النت', amount: 90_000, nextDueDate: inDays(10) });
    const target = await goal(f, { name: 'مصيف', icon: 'home', monthlyContribution: 240_000 });
    await goal(f, { name: 'جاهز', targetAmount: 1_000, monthlyContribution: 5_000 }).then((done) =>
      f
        .auth(http.post(`/v1/goals/${done.id}/contributions`))
        .send({ type: 'DEPOSIT', amount: 1_000 }),
    );
    await f
      .auth(http.post(`/v1/goals/${target.id}/contributions`))
      .send({ type: 'DEPOSIT', amount: 60_000 })
      .expect(201);
    await f.expense(cash, 120_000, 'groceries', { occurredAt: at(30) });
    await f.expense(cash, 40_000, 'fun', { occurredAt: at(31) });
    await f
      .auth(http.post(`/v1/recurring/${rent.id}/pay`))
      .send({ accountId: cash })
      .expect(201);

    const body = await plan(f);
    expect(body.income).toMatchObject({ expected: 1_200_000, received: 1_200_000 });
    expect(body.obligations).toMatchObject({ total: 510_000, paid: 420_000, unpaid: 90_000 });
    expect(body.obligations.percentOfIncome).toBe(42.5);
    expect(body.goals.plannedMonthly).toBe(241_000);
    expect(body.goals.items).toHaveLength(2);
    expect(body.discretionary).toEqual({ pool: 449_000, spent: 160_000, remaining: 289_000 });
    expect(body.settings).toMatchObject({ strategy: 'RULE_50_30_20', emergencyMonths: 3 });

    const [essentials, wants, savings] = body.buckets;
    expect(essentials).toMatchObject({ key: 'ESSENTIALS', percent: 50, planned: 600_000 });
    expect(essentials.spent).toBe(120_000 + 420_000);
    expect(wants).toMatchObject({ key: 'WANTS', percent: 30, planned: 360_000, spent: 40_000 });
    expect(savings).toMatchObject({ key: 'SAVINGS', percent: 20, planned: 240_000, spent: 61_000 });
    expect(savings.status).toBe('BEHIND');
    expect(essentials.planned + wants.planned + savings.planned).toBe(1_200_000);

    const types = body.timeline.map((entry: { type: string }) => entry.type);
    expect(types[0]).toBe('INCOME');
    expect(types.at(-1)).toBe('LEFTOVER');
    expect(types.filter((type: string) => type === 'OBLIGATION')).toHaveLength(2);
    expect(body.timeline.find((e: { type: string }) => e.type === 'GOALS').amount).toBe(-241_000);
    expect(body.timeline.at(-1).amount).toBe(449_000);
    const dated = body.timeline.filter((e: { date: string | null }) => e.date);
    expect(dated.map((e: { date: string }) => e.date)).toEqual(
      [...dated.map((e: { date: string }) => e.date)].sort(),
    );
    expect(body.timeline.find((e: { title: string | null }) => e.title === 'الإيجار').status).toBe(
      'DONE',
    );
    expect(body.timeline.find((e: { title: string | null }) => e.title === 'النت').status).toBe(
      'PENDING',
    );
  });

  it('switches to pay-yourself-first and keeps the splits adding up', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_000_000, 'salary', { occurredAt: at(1) });
    const body = await f
      .auth(http.patch('/v1/plan'))
      .send({ strategy: 'PAY_YOURSELF_FIRST', savingsPercent: 30 })
      .expect(200)
      .then((r) => r.body);

    expect(body.settings).toMatchObject({ strategy: 'PAY_YOURSELF_FIRST', savingsPercent: 30 });
    const split = body.strategies.find(
      (s: { code: string }) => s.code === 'PAY_YOURSELF_FIRST',
    ).split;
    expect(split).toEqual({ essentials: 44, wants: 26, savings: 30 });
    expect(body.buckets.map((b: { percent: number }) => b.percent)).toEqual([44, 26, 30]);
    expect(body.buckets.reduce((s: number, b: { planned: number }) => s + b.planned, 0)).toBe(
      1_000_000,
    );
  });

  it('distinguishes received income from the unreceived forecast in the timeline', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 100_000, 'salary', { occurredAt: at(1), title: 'المرتب' });
    const body = await f
      .auth(http.patch('/v1/plan'))
      .send({ expectedIncome: 120_000 })
      .expect(200)
      .then((response) => response.body);
    expect(body.income).toMatchObject({ received: 100_000, expected: 120_000 });
    expect(body.timeline.filter((entry: { type: string }) => entry.type === 'INCOME')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: 'DONE', amount: 100_000 }),
        expect.objectContaining({
          status: 'EXPECTED',
          amount: 20_000,
          title: 'دخل متوقع لسه ما اتقبضش',
        }),
      ]),
    );
    expect(body.timeline.at(-1).amount).toBe(120_000);
  });

  it('validates plan changes', async () => {
    const { f } = await setup();
    await f.auth(http.patch('/v1/plan')).send({ strategy: 'NOPE' }).expect(400);
    await f.auth(http.patch('/v1/plan')).send({ savingsPercent: 95 }).expect(400);
    await f.auth(http.patch('/v1/plan')).send({ emergencyMonths: 0 }).expect(400);
    await f.auth(http.patch('/v1/plan')).send({ expectedIncome: -5 }).expect(400);
    const cleared = await f
      .auth(http.patch('/v1/plan'))
      .send({ expectedIncome: null })
      .expect(200)
      .then((r) => r.body);
    expect(cleared.settings.expectedIncome).toBeNull();
  });

  it('is empty and calm with no income: no score, no division by zero, one clear hint', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const body = await plan(f);
    expect(body.income).toMatchObject({ expected: 0, source: 'NONE' });
    expect(body.obligations.percentOfIncome).toBeNull();
    expect(body.buckets.map((b: { planned: number }) => b.planned)).toEqual([0, 0, 0]);
    expect(body.health.score).toBeNull();
    expect(body.emergency).toMatchObject({ goalId: null, months: null, saved: 0 });
    expect(body.insights[0].code).toBe('NO_INCOME');
    expect(body.timeline.map((e: { type: string }) => e.type)).toEqual(['LEFTOVER']);
  });

  it('describes the emergency fund against recent spending and the target months', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_200_000, 'salary', { occurredAt: at(1) });
    await f.expense(cash, 300_000, 'food', { occurredAt: at(30) });
    const fund = await goal(f, {
      kind: 'EMERGENCY',
      name: 'طوارئ',
      icon: 'shield',
      targetAmount: 900_000,
      monthlyContribution: 100_000,
    });
    await f
      .auth(http.post(`/v1/goals/${fund.id}/contributions`))
      .send({ type: 'DEPOSIT', amount: 450_000 })
      .expect(201);

    const body = await plan(f);
    expect(body.emergency).toMatchObject({
      goalId: fund.id,
      saved: 450_000,
      target: 900_000,
      months: 1.5,
      targetMonths: 3,
      monthlySpending: 300_000,
      recommendedTarget: 900_000,
    });
    expect(body.emergency.etaDate).not.toBeNull();
    expect(body.insights.map((i: { code: string }) => i.code)).toContain('EMERGENCY_LOW');
  });

  it('saves a five-bucket split with zero buckets and tracks debt repayments', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_000_000, 'salary', { occurredAt: at(1) });
    const lender = await f.person();
    const loan = await f.debt(lender, { direction: 'BORROWED', amount: 300_000 });
    await f
      .auth(http.post(`/v1/debts/${loan.id}/payments`))
      .send({ amount: 50_000, accountId: cash })
      .expect(201);

    const body = await f
      .auth(http.patch('/v1/plan'))
      .send({
        allocation: { essentials: 0, wants: 33, savings: 17, investments: 30, debts: 20 },
      })
      .expect(200)
      .then((r) => r.body);

    expect(body.settings.allocation).toEqual({
      essentials: 0,
      wants: 33,
      savings: 17,
      investments: 30,
      debts: 20,
    });
    expect(body.buckets.map((b: { key: string }) => b.key)).toEqual([
      'ESSENTIALS',
      'WANTS',
      'SAVINGS',
      'INVESTMENTS',
      'DEBTS',
    ]);
    expect(body.buckets.reduce((s: number, b: { planned: number }) => s + b.planned, 0)).toBe(
      1_000_000,
    );
    const debts = body.buckets.find((b: { key: string }) => b.key === 'DEBTS');
    expect(debts).toMatchObject({ planned: 200_000, spent: 50_000, status: 'BEHIND' });
    expect(body.investment).toMatchObject({
      source: 'INVESTMENTS_BUCKET',
      planned: 300_000,
      remainingSavings: 170_000,
      split: [],
    });

    const back = await f
      .auth(http.patch('/v1/plan'))
      .send({ strategy: 'RULE_50_30_20' })
      .expect(200)
      .then((r) => r.body);
    expect(back.settings.allocation).toBeNull();
    expect(back.buckets).toHaveLength(3);
  });

  it('shares the investment money across kinds and keeps it after unrelated edits', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_000_000, 'salary', { occurredAt: at(1) });
    await f
      .auth(http.patch('/v1/plan'))
      .send({
        investmentPercent: 50,
        investmentSplit: [
          { kind: 'GOLD', percent: 50 },
          { kind: 'FUND', percent: 30 },
          { kind: 'CERTIFICATE', percent: 20 },
          { kind: 'CRYPTO', percent: 0 },
        ],
      })
      .expect(200);
    const body = await f
      .auth(http.patch('/v1/plan'))
      .send({ emergencyMonths: 6 })
      .expect(200)
      .then((r) => r.body);

    expect(body.settings.investmentSplit).toEqual([
      { kind: 'GOLD', percent: 50 },
      { kind: 'FUND', percent: 30 },
      { kind: 'CERTIFICATE', percent: 20 },
    ]);
    expect(body.investment).toEqual({
      source: 'SAVINGS_SHARE',
      percentOfSavings: 50,
      planned: 100_000,
      remainingSavings: 100_000,
      split: [
        { kind: 'GOLD', percent: 50, amount: 50_000 },
        { kind: 'FUND', percent: 30, amount: 30_000 },
        { kind: 'CERTIFICATE', percent: 20, amount: 20_000 },
      ],
    });

    const cleared = await f
      .auth(http.patch('/v1/plan'))
      .send({ investmentSplit: null })
      .expect(200)
      .then((r) => r.body);
    expect(cleared.settings.investmentSplit).toBeNull();
    expect(cleared.investment.split).toEqual([]);
  });

  it('rejects splits that do not add up or repeat a kind', async () => {
    const { f } = await setup();
    const patch = (body: Record<string, unknown>) =>
      f.auth(http.patch('/v1/plan')).send(body).expect(400);
    await patch({ allocation: { essentials: 50, wants: 30, savings: 10, investments: 5 } });
    await patch({
      allocation: { essentials: 50, wants: 30, savings: 20, debts: -5, investments: 5 },
    });
    await patch({ allocation: { essentials: 50, wants: 30, savings: 20, extra: 0 } });
    await patch({ investmentSplit: [{ kind: 'GOLD', percent: 90 }] });
    await patch({
      investmentSplit: [
        { kind: 'GOLD', percent: 50 },
        { kind: 'GOLD', percent: 50 },
      ],
    });
    await patch({ investmentSplit: [{ kind: 'HOUSE', percent: 100 }] });
    await patch({ investmentSplit: [] });
  });

  it('previews the amounts of a split without saving it', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 999_999, 'salary', { occurredAt: at(1) });
    const preview = await f
      .auth(http.post('/v1/plan/preview'))
      .send({
        allocation: { essentials: 40, wants: 20, savings: 15, investments: 25 },
        investmentSplit: [
          { kind: 'GOLD', percent: 60 },
          { kind: 'YIELD_PRODUCT', percent: 40 },
        ],
      })
      .expect(200)
      .then((r) => r.body);

    expect(preview.income).toBe(999_999);
    expect(
      preview.buckets.map((b: { key: string; planned: number }) => [b.key, b.planned]),
    ).toEqual([
      ['ESSENTIALS', 399_999],
      ['WANTS', 200_000],
      ['SAVINGS', 150_000],
      ['INVESTMENTS', 250_000],
      ['DEBTS', 0],
    ]);
    expect(preview.investment.planned).toBe(250_000);
    expect(
      preview.investment.split.reduce((s: number, line: { amount: number }) => s + line.amount, 0),
    ).toBe(250_000);
    expect((await plan(f)).settings.allocation).toBeNull();

    await f
      .auth(http.post('/v1/plan/preview'))
      .send({ allocation: { essentials: 40, wants: 20, savings: 15 } })
      .expect(400);
    await http.post('/v1/plan/preview').send({}).expect(401);
  });

  it('gives each strategy its amounts and says how many months the spending average uses', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_000_000, 'salary', { occurredAt: at(1), title: '  ' });
    const body = await plan(f);
    const rule = body.strategies.find((s: { code: string }) => s.code === 'RULE_50_30_20');
    expect(rule.amounts).toEqual({ essentials: 500_000, wants: 300_000, savings: 200_000 });
    expect(body.emergency.spendingMonths).toBe(0);
    const income = body.timeline.find(
      (e: { type: string; status: string }) => e.type === 'INCOME' && e.status === 'DONE',
    );
    expect(income.title).toBeNull();
  });

  it('keeps users apart', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_200_000, 'salary', { occurredAt: at(1) });
    const other = finance(http, (await signIn('01099998888')).bearer);
    expect((await plan(other)).income.received).toBe(0);
    await http.get('/v1/plan').expect(401);
    await http.get('/v1/safe-to-spend').expect(401);
    await http.get('/v1/health-score').expect(401);
  });
});

describe('health score', () => {
  async function scenario(spend: number) {
    const ctx = await setup();
    await ctx.f.income(ctx.cash, 1_200_000, 'salary', { occurredAt: ctx.at(1) });
    await ctx.f.expense(ctx.cash, spend, 'food', { occurredAt: ctx.at(30) });
    return ctx;
  }

  it('scores each named part with a reason in the user locale', async () => {
    const { f } = await scenario(960_000);
    const fund = await goal(f, {
      kind: 'EMERGENCY',
      name: 'طوارئ',
      targetAmount: 3_000_000,
      monthlyContribution: 0,
    });
    await f
      .auth(http.post(`/v1/goals/${fund.id}/contributions`))
      .send({ type: 'DEPOSIT', amount: 2_880_000 })
      .expect(201);
    await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'أكل',
        amount: 2_000_000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);

    const body = await health(f);
    expect(body.score).toBe(100);
    expect(body.label).toBe('EXCELLENT');
    expect(body.labelText).toBe('ممتازة');
    expect(body.nextStep).toBeNull();
    const keys = body.components.map((c: { key: string }) => c.key);
    expect(keys).toEqual([
      'SAVINGS_RATE',
      'EMERGENCY_FUND',
      'DEBT_LOAD',
      'FIXED_COSTS',
      'BUDGET_ADHERENCE',
    ]);
    expect(body.components[0]).toMatchObject({
      score: 100,
      status: 'GOOD',
      value: 20,
      target: 20,
      unit: 'PERCENT',
      reason: { code: 'ON_TARGET', text: 'بتدخر 20% من دخلك، والهدف 20%' },
    });
    expect(body.components[1]).toMatchObject({ value: 3, target: 3, score: 100 });
  });

  it('drops with overspending and advises on the weakest part', async () => {
    const { f } = await scenario(1_320_000);
    const body = await health(f);
    expect(body.components[0]).toMatchObject({ score: 0, reason: { code: 'NOT_SAVING' } });
    expect(body.score).toBeLessThan(80);
    expect(body.nextStep).toMatchObject({ component: 'SAVINGS_RATE' });
    expect(body.nextStep.message).toContain('80');
  });

  it('weighs borrowed money against income and penalises overdue debts', async () => {
    const { f, cash } = await scenario(100_000);
    const person = await f.person();
    await f.debt(person, {
      direction: 'BORROWED',
      accountId: cash,
      amount: 600_000,
      dueAt: '2020-01-01',
    });
    const body = await health(f);
    const debt = body.components.find((c: { key: string }) => c.key === 'DEBT_LOAD');
    expect(debt).toMatchObject({ value: 0.5, reason: { code: 'OVERDUE' } });
    expect(debt.score).toBe(Math.round(100 - (0.5 / 3) * 100 - 15));
  });

  it('counts lent money as no debt', async () => {
    const { f, cash } = await scenario(100_000);
    const person = await f.person();
    await f.debt(person, { direction: 'LENT', accountId: cash, amount: 600_000 });
    const debt = (await health(f)).components.find((c: { key: string }) => c.key === 'DEBT_LOAD');
    expect(debt).toMatchObject({ score: 100, reason: { code: 'NONE' } });
  });

  it('judges budgets and ignores them when there are none', async () => {
    const { f } = await scenario(100_000);
    const none = (await health(f)).components.at(-1);
    expect(none).toMatchObject({ score: null, status: 'UNKNOWN' });
    await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'أكل',
        amount: 50_000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);
    expect((await health(f)).components.at(-1)).toMatchObject({
      score: 0,
      reason: { code: 'OVER', text: '1 من 1 ميزانيات عدّت الحد' },
    });
  });

  it('answers in English when the profile says so', async () => {
    const { f, bearer } = await scenario(960_000);
    await http.patch('/v1/me').set('Authorization', bearer).send({ locale: 'en' }).expect(200);
    const body = await health(f);
    expect(body.labelText).toBe('Good');
    expect(body.components[0].reason.text).toBe('You save 20% of your income, the goal is 20%');
  });

  it('is empty for a user with nothing recorded', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const body = await health(f);
    expect(body).toMatchObject({ score: null, label: null, labelText: null, delta: null });
    expect(body.components).toHaveLength(5);
  });

  it('shows the change since the previous period from the kept snapshot', async () => {
    const { f, userId, periodStart } = await scenario(960_000);
    const first = await health(f);
    expect(first.delta).toBeNull();
    await db.healthSnapshot.create({
      data: { userId, periodStart: addLocalDays(periodStart, -30), score: 60 },
    });
    const second = await health(f);
    expect(second).toMatchObject({ previousScore: 60 });
    expect(second.delta).toBe(second.score - 60);
    expect(await db.healthSnapshot.count({ where: { userId } })).toBe(2);
  });

  it('is part of the plan and agrees with the endpoint', async () => {
    const { f } = await scenario(960_000);
    expect((await plan(f)).health).toEqual(await health(f));
  });
});

describe('home dashboard', () => {
  it('carries safe-to-spend and a goals preview', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 1_200_000, 'salary', { occurredAt: at(1) });
    await f.auth(http.post('/v1/subscription/trial')).expect(201);
    for (const name of ['أ', 'ب', 'ج', 'د'])
      await goal(f, { name: `هدف ${name}`, monthlyContribution: 0 });
    const done = await goal(f, { name: 'مكتمل', targetAmount: 100, monthlyContribution: 0 });
    await f
      .auth(http.post(`/v1/goals/${done.id}/contributions`))
      .send({ type: 'DEPOSIT', amount: 100 })
      .expect(201);

    const { body } = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(body.safeToSpend).toEqual(await safe(f));
    expect(body.safeToSpend.inputs.expectedIncome).toBe(1_200_000);
    expect(body.goals).toHaveLength(3);
    expect(body.goals.every((g: { status: string }) => g.status !== 'DONE')).toBe(true);
  });
});
