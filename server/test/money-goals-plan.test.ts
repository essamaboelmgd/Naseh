/* eslint-disable @typescript-eslint/no-unsafe-return -- response bodies are untyped JSON that each test asserts field by field */
import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  dateKey,
  localDate,
  periodContaining,
  startOfToday,
} from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn, container } = useTestApp();

type Finance = ReturnType<typeof finance>;

const MAX_SALARY_DAY = 28;
const PERIOD_AGE_DAYS = 4;
const inDays = (days: number) => dateKey(addLocalDays(startOfToday(), days));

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
  return { f, cash, at, userId: user.id, salaryDay };
}

const safe = (f: Finance) =>
  f
    .auth(http.get('/v1/safe-to-spend'))
    .expect(200)
    .then((r) => r.body);

const bill = (f: Finance, body: Record<string, unknown>) =>
  f
    .auth(http.post('/v1/recurring'))
    .send({
      kind: 'BILL',
      name: 'الإيجار',
      amount: 500_000,
      frequency: 'MONTHLY',
      nextDueDate: inDays(5),
      ...body,
    })
    .expect(201)
    .then((r) => r.body as { id: string });

const pay = (f: Finance, id: string) =>
  f
    .auth(http.post(`/v1/recurring/${id}/pay`))
    .send({})
    .expect(201);

describe('a bill counts in exactly one place (M-03)', () => {
  it('paid early, it is an obligation of the period it was paid in and of no other', async () => {
    const { f, cash, at, userId, salaryDay } = await setup();
    await f.income(cash, 2_000_000, 'salary', { occurredAt: at(1) });
    const { period } = await safe(f);
    const dueNextPeriod = dateKey(new Date(period.end));
    const rent = await bill(f, { accountId: cash, nextDueDate: dueNextPeriod });
    const before = await safe(f);

    await pay(f, rent.id);
    const after = await safe(f);

    expect(after.inputs.obligationsTotal).toBe(500_000);
    expect(after.inputs.obligationsUnpaid).toBe(0);
    expect(after.inputs.spentThisPeriod).toBe(0);
    expect(after.inputs.pool).toBe(before.inputs.pool - 500_000);

    const next = periodContaining(new Date(period.end), salaryDay);
    const later = await container.recurring.obligations(userId, next, 'EGP');
    expect(later).toHaveLength(0);
  });

  it('paid late, it costs today the same as paying it on time', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 2_000_000, 'salary', { occurredAt: at(1) });
    const rent = await bill(f, {
      accountId: cash,
      frequency: 'QUARTERLY',
      nextDueDate: inDays(-20),
    });
    const before = await safe(f);
    expect(before.inputs.obligationsTotal).toBe(500_000);

    await pay(f, rent.id);
    const after = await safe(f);

    expect(after.inputs.obligationsTotal).toBe(500_000);
    expect(after.inputs.obligationsUnpaid).toBe(0);
    expect(after.inputs.spentThisPeriod).toBe(0);
    expect(after.availableToday).toBe(before.availableToday);
    expect(after.dailyAllowance).toBe(before.dailyAllowance);
  });
});

describe('goals in the plan (M-09, M-13)', () => {
  it('sets aside no more than what is left to save', async () => {
    const { f, cash, at } = await setup();
    await f.income(cash, 2_000_000, 'salary', { occurredAt: at(1) });
    const goal = await f
      .auth(http.post('/v1/goals'))
      .send({ name: 'مصيف', targetAmount: 1_000_000, monthlyContribution: 200_000 })
      .expect(201);
    await f
      .auth(http.post(`/v1/goals/${goal.body.id}/contributions`))
      .send({
        type: 'DEPOSIT',
        amount: 950_000,
        occurredAt: new Date(new Date((await safe(f)).period.start).getTime() - 1000).toISOString(),
      })
      .expect(201);
    expect((await safe(f)).inputs.goalContributions).toBe(50_000);
  });

  it('keeps deposits made this period reserved after the monthly target is met', async () => {
    const { f } = await setup();
    const goal = await f
      .auth(http.post('/v1/goals'))
      .send({ name: 'مصيف', targetAmount: 1_000_000, monthlyContribution: 200_000 })
      .expect(201);
    await f
      .auth(http.post(`/v1/goals/${goal.body.id}/contributions`))
      .send({ type: 'DEPOSIT', amount: 950_000 })
      .expect(201);
    expect((await safe(f)).inputs.goalContributions).toBe(950_000);
  });

  it('is not behind on its own deadline day, only after it', async () => {
    const { f } = await setup();
    const create = (deadline: string) =>
      f
        .auth(http.post('/v1/goals'))
        .send({ name: 'مصيف', targetAmount: 600_000, monthlyContribution: 0, deadline })
        .expect(201)
        .then((r) => r.body);
    const today = await create(inDays(0));
    expect(today.monthsLeft).toBe(1);
    expect(today.monthlyNeeded).toBe(600_000);
    const yesterday = await create(inDays(-1));
    expect(yesterday.monthsLeft).toBe(0);
    expect(yesterday.status).toBe('BEHIND');
  });
});

describe('concurrent goal withdrawals (M-04)', () => {
  it('cannot withdraw more than what is saved', async () => {
    const { f } = await setup();
    const goal = await f
      .auth(http.post('/v1/goals'))
      .send({ name: 'مصيف', targetAmount: 1_000_000 })
      .expect(201);
    await f
      .auth(http.post(`/v1/goals/${goal.body.id}/contributions`))
      .send({ type: 'DEPOSIT', amount: 30_000 })
      .expect(201);
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        f
          .auth(http.post(`/v1/goals/${goal.body.id}/contributions`))
          .send({ type: 'WITHDRAWAL', amount: 30_000 })
          .then((r) => r.status),
      ),
    );
    expect(results.filter((status) => status === 201)).toHaveLength(1);
    const detail = await f.auth(http.get(`/v1/goals/${goal.body.id}`)).expect(200);
    expect(detail.body.goal.savedAmount).toBe(0);
    expect(detail.body.contributions).toHaveLength(2);
  });
});
