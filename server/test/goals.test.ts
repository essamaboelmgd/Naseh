import { describe, expect, it } from 'vitest';
import { addLocalMonths, dateKey, localDate, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

type Finance = ReturnType<typeof finance>;

async function setup(phone?: string) {
  const { bearer, user } = await signIn(phone);
  return { f: finance(http, bearer), bearer, userId: user.id };
}

const monthsAhead = (months: number) => {
  const today = startOfToday();
  return dateKey(addLocalMonths(today, months, localDate(today).day));
};

const createGoal = (f: Finance, body: Record<string, unknown> = {}) =>
  f.auth(http.post('/v1/goals')).send({ name: 'مصيف الساحل', targetAmount: 800_000, ...body });

async function made(f: Finance, body: Record<string, unknown> = {}) {
  return (await createGoal(f, body).expect(201)).body as { id: string };
}

const contribute = (f: Finance, id: string, body: Record<string, unknown>) =>
  f.auth(http.post(`/v1/goals/${id}/contributions`)).send(body);

describe('creating and reading goals', () => {
  it('creates a goal with defaults and no progress', async () => {
    const { f } = await setup();
    const response = await createGoal(f).expect(201);
    expect(response.body).toMatchObject({
      kind: 'CUSTOM',
      name: 'مصيف الساحل',
      icon: 'sparkles',
      priority: false,
      targetAmount: 800_000,
      savedAmount: 0,
      remainingAmount: 800_000,
      percent: 0,
      monthlyContribution: 0,
      deadline: null,
      monthlyNeeded: null,
      etaDate: null,
      status: 'ON_TRACK',
      completedAt: null,
      archived: false,
    });
  });

  it('rejects bad input', async () => {
    const { f } = await setup();
    await createGoal(f, { name: 'ا' }).expect(400);
    await createGoal(f, { targetAmount: 0 }).expect(400);
    await createGoal(f, { icon: 'nope' }).expect(400);
    await createGoal(f, { deadline: '15-01-2027' }).expect(400);
    await http.post('/v1/goals').send({}).expect(401);
  });

  it('works out monthly need, ETA and status from the deadline and the planned amount', async () => {
    const { f } = await setup();
    await f.auth(http.post('/v1/subscription/trial')).expect(201);
    const onTrack = await made(f, { deadline: monthsAhead(8), monthlyContribution: 100_000 });
    const behind = await made(f, {
      name: 'عربية',
      deadline: monthsAhead(4),
      monthlyContribution: 100_000,
    });
    const noPlan = await made(f, { name: 'لابتوب', deadline: monthsAhead(4) });

    const { body } = await f.auth(http.get('/v1/goals')).expect(200);
    const byId = new Map<string, Record<string, unknown>>(
      body.goals.map((goal: { id: string }) => [goal.id, goal]),
    );
    expect(byId.get(onTrack.id)).toMatchObject({
      etaMonths: 8,
      status: 'ON_TRACK',
      shortfall: 0,
    });
    const slow = byId.get(behind.id) as { monthlyNeeded: number; shortfall: number };
    expect(slow).toMatchObject({ status: 'BEHIND', etaMonths: 8 });
    expect(slow.monthlyNeeded).toBeGreaterThan(100_000);
    expect(slow.shortfall).toBe(slow.monthlyNeeded - 100_000);
    expect(byId.get(noPlan.id)).toMatchObject({ status: 'BEHIND', etaDate: null });
    expect(body.summary.plannedMonthly).toBe(200_000);
  });

  it('summarises the active goals and names the nearest to its target', async () => {
    const { f } = await setup();
    const far = await made(f, { name: 'بعيد', targetAmount: 1_000_000 });
    const near = await made(f, { name: 'قريب', targetAmount: 100_000 });
    await contribute(f, far.id, { type: 'DEPOSIT', amount: 100_000 }).expect(201);
    await contribute(f, near.id, { type: 'DEPOSIT', amount: 60_000 }).expect(201);

    const { body } = await f.auth(http.get('/v1/goals')).expect(200);
    expect(body.summary).toMatchObject({
      activeCount: 2,
      completedCount: 0,
      totalSaved: 160_000,
      totalTarget: 1_100_000,
      percent: 14,
      nearestId: near.id,
      lastCompleted: null,
    });
    expect(body.summary.recentContributions).toHaveLength(2);
    expect(body.summary.recentContributions[0]).toMatchObject({
      goalName: 'قريب',
      type: 'DEPOSIT',
      amount: 60_000,
    });
  });

  it('projects six months back and six ahead from the planned contributions', async () => {
    const { f } = await setup();
    const goal = await made(f, { targetAmount: 500_000, monthlyContribution: 100_000 });
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 150_000 }).expect(201);
    const { series } = (await f.auth(http.get('/v1/goals')).expect(200)).body.summary;

    expect(series).toHaveLength(12);
    expect(series.filter((point: { projected: boolean }) => point.projected)).toHaveLength(6);
    expect(series[0].saved).toBe(0);
    expect(series[5]).toMatchObject({ saved: 150_000, projected: false });
    expect(series[6]).toMatchObject({ saved: 250_000, projected: true });
    expect(series[11].saved).toBe(500_000);
  });

  it('hides archived goals unless asked', async () => {
    const { f } = await setup();
    const goal = await made(f);
    await f
      .auth(http.patch(`/v1/goals/${goal.id}`))
      .send({ archived: true })
      .expect(200);
    expect((await f.auth(http.get('/v1/goals')).expect(200)).body.goals).toHaveLength(0);
    const all = await f.auth(http.get('/v1/goals?includeArchived=true')).expect(200);
    expect(all.body.goals).toHaveLength(1);
    expect(all.body.goals[0].archived).toBe(true);
  });
});

describe('deposits and withdrawals', () => {
  it('records them, linked to an account or not, without touching balances', async () => {
    const { f } = await setup();
    const cash = await f.account({ openingBalance: 500_000 });
    const goal = await made(f);

    const linked = await contribute(f, goal.id, {
      type: 'DEPOSIT',
      amount: 25_000,
      accountId: cash,
      note: 'إيداع شهري',
    }).expect(201);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 100_000 }).expect(201);
    const after = await contribute(f, goal.id, { type: 'WITHDRAWAL', amount: 10_000 }).expect(201);

    expect(linked.body.goal.savedAmount).toBe(25_000);
    expect(after.body.goal).toMatchObject({ savedAmount: 115_000, percent: 14 });
    expect(after.body.contributions).toHaveLength(3);
    const entry = after.body.contributions.find((c: { note: string | null }) => c.note);
    expect(entry).toMatchObject({ type: 'DEPOSIT', account: { id: cash, name: 'كاش' } });
    expect(await f.balance(cash)).toBe(500_000);
  });

  it('refuses to withdraw more than what is saved', async () => {
    const { f } = await setup();
    const goal = await made(f);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 5_000 }).expect(201);
    const response = await contribute(f, goal.id, { type: 'WITHDRAWAL', amount: 5_001 }).expect(
      400,
    );
    expect(response.body.error.details).toMatchObject({ reason: 'EXCEEDS_SAVED', saved: 5_000 });
  });

  it('rejects invalid amounts, foreign accounts and archived goals', async () => {
    const { f } = await setup();
    const goal = await made(f);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 0 }).expect(400);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 1.5 }).expect(400);

    const other = await setup('01099998888');
    const foreign = await other.f.account();
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 100, accountId: foreign }).expect(404);

    await f
      .auth(http.patch(`/v1/goals/${goal.id}`))
      .send({ archived: true })
      .expect(200);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 100 }).expect(400);
  });

  it('completes a goal at the target, and reopens it when money is withdrawn', async () => {
    const { f } = await setup();
    const goal = await made(f, { targetAmount: 100_000 });
    const done = await contribute(f, goal.id, { type: 'DEPOSIT', amount: 120_000 }).expect(201);
    expect(done.body.goal).toMatchObject({
      status: 'DONE',
      percent: 100,
      remainingAmount: 0,
      monthlyNeeded: 0,
      monthsToComplete: 1,
    });
    expect(done.body.goal.completedAt).not.toBeNull();

    const list = await f.auth(http.get('/v1/goals')).expect(200);
    expect(list.body.summary).toMatchObject({ activeCount: 0, completedCount: 1 });
    expect(list.body.summary.lastCompleted.id).toBe(goal.id);

    const reopened = await contribute(f, goal.id, { type: 'WITHDRAWAL', amount: 50_000 }).expect(
      201,
    );
    expect(reopened.body.goal).toMatchObject({ status: 'ON_TRACK', completedAt: null });
  });

  it('completes when the target is lowered to what is already saved', async () => {
    const { f } = await setup();
    const goal = await made(f);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 300_000 }).expect(201);
    const response = await f
      .auth(http.patch(`/v1/goals/${goal.id}`))
      .send({ targetAmount: 300_000 })
      .expect(200);
    expect(response.body.status).toBe('DONE');
  });

  it('undoes a contribution, but not a deposit that was already withdrawn', async () => {
    const { f } = await setup();
    const goal = await made(f);
    const first = await contribute(f, goal.id, { type: 'DEPOSIT', amount: 40_000 }).expect(201);
    const deposit = first.body.contributions[0].id as string;
    const second = await contribute(f, goal.id, { type: 'WITHDRAWAL', amount: 30_000 }).expect(201);
    const withdrawal = second.body.contributions.find(
      (c: { type: string }) => c.type === 'WITHDRAWAL',
    ).id as string;

    const blocked = await f
      .auth(http.delete(`/v1/goals/${goal.id}/contributions/${deposit}`))
      .expect(400);
    expect(blocked.body.error.details.reason).toBe('WITHDRAWN_ALREADY');

    const undone = await f
      .auth(http.delete(`/v1/goals/${goal.id}/contributions/${withdrawal}`))
      .expect(200);
    expect(undone.body.goal.savedAmount).toBe(40_000);
    await f.auth(http.delete(`/v1/goals/${goal.id}/contributions/${withdrawal}`)).expect(404);
  });
});

describe('changing and removing goals', () => {
  it('edits fields and the deadline, and clears the deadline with null', async () => {
    const { f } = await setup();
    const goal = await made(f, { deadline: monthsAhead(6) });
    const edited = await f
      .auth(http.patch(`/v1/goals/${goal.id}`))
      .send({ name: 'مصيف', priority: true, monthlyContribution: 50_000, deadline: null })
      .expect(200);
    expect(edited.body).toMatchObject({
      name: 'مصيف',
      priority: true,
      monthlyContribution: 50_000,
      deadline: null,
      etaMonths: 16,
    });
  });

  it('deletes a goal with its history', async () => {
    const { f } = await setup();
    const goal = await made(f);
    await contribute(f, goal.id, { type: 'DEPOSIT', amount: 100 }).expect(201);
    await f.auth(http.delete(`/v1/goals/${goal.id}`)).expect(204);
    await f.auth(http.get(`/v1/goals/${goal.id}`)).expect(404);
    expect(await db.goalContribution.count()).toBe(0);
  });

  it('keeps goals private to their owner', async () => {
    const { f } = await setup();
    const goal = await made(f);
    const other = await setup('01099998888');
    await other.f.auth(http.get(`/v1/goals/${goal.id}`)).expect(404);
    await other.f
      .auth(http.patch(`/v1/goals/${goal.id}`))
      .send({ name: 'سرقة' })
      .expect(404);
    await other.f.auth(http.delete(`/v1/goals/${goal.id}`)).expect(404);
    await contribute(other.f, goal.id, { type: 'DEPOSIT', amount: 100 }).expect(404);
    expect((await other.f.auth(http.get('/v1/goals')).expect(200)).body.goals).toHaveLength(0);
  });

  it('allows one active emergency fund', async () => {
    const { f } = await setup();
    await made(f, { kind: 'EMERGENCY', name: 'طوارئ', icon: 'shield' });
    const second = await createGoal(f, { kind: 'EMERGENCY', name: 'طوارئ تاني' }).expect(400);
    expect(second.body.error.details).toMatchObject({ field: 'kind', reason: 'ALREADY_EXISTS' });
  });
});

describe('goal plan limit', () => {
  it('lets Free users create more than the former quota', async () => {
    const { f } = await setup();
    for (let index = 0; index < 4; index += 1) {
      await createGoal(f, { name: `Goal ${index}` }).expect(201);
    }
  });
});

describe('correcting a deposit or withdrawal', () => {
  const at = (f: Finance, goalId: string, entryId: string) =>
    f.auth(http.patch(`/v1/goals/${goalId}/contributions/${entryId}`));

  async function saved(f: Finance, id: string, type: string, amount: number) {
    const { body } = await contribute(f, id, { type, amount }).expect(201);
    return (body.contributions as { id: string; type: string; amount: number }[]).find(
      (entry) => entry.type === type && entry.amount === amount,
    ) as { id: string };
  }

  it('changes amount, date, note and account without touching balances', async () => {
    const { f } = await setup();
    const goal = await made(f);
    const cash = await f.account({ openingBalance: 500_000 });
    const bank = await f.account({ name: 'بنك', openingBalance: 300_000 });
    const first = await contribute(f, goal.id, {
      type: 'DEPOSIT',
      amount: 100_000,
      accountId: cash,
      note: 'قديم',
    }).expect(201);
    const entry = first.body.contributions[0] as { id: string };
    const occurredAt = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const { body } = await at(f, goal.id, entry.id)
      .send({ amount: 60_000, accountId: bank, note: 'مكافأة', occurredAt })
      .expect(200);
    expect(body.goal).toMatchObject({ savedAmount: 60_000, lastContributionAt: occurredAt });
    expect(body.contributions).toHaveLength(1);
    expect(body.contributions[0]).toMatchObject({
      id: entry.id,
      type: 'DEPOSIT',
      amount: 60_000,
      account: { id: bank },
      note: 'مكافأة',
      occurredAt,
    });
    expect(await f.balance(cash)).toBe(500_000);
    expect(await f.balance(bank)).toBe(300_000);

    const cleared = await at(f, goal.id, entry.id)
      .send({ accountId: null, note: null })
      .expect(200);
    expect(cleared.body.contributions[0]).toMatchObject({
      amount: 60_000,
      account: null,
      note: null,
    });
  });

  it('completes and reopens the goal as the amount changes', async () => {
    const { f } = await setup();
    const goal = await made(f, { targetAmount: 100_000 });
    const entry = await saved(f, goal.id, 'DEPOSIT', 40_000);
    const done = await at(f, goal.id, entry.id).send({ amount: 100_000 }).expect(200);
    expect(done.body.goal).toMatchObject({ status: 'DONE', remainingAmount: 0 });
    expect(done.body.goal.completedAt).not.toBeNull();
    const open = await at(f, goal.id, entry.id).send({ amount: 99_999 }).expect(200);
    expect(open.body.goal.completedAt).toBeNull();
  });

  it('never leaves more withdrawn than was deposited', async () => {
    const { f } = await setup();
    const goal = await made(f);
    const deposit = await saved(f, goal.id, 'DEPOSIT', 100_000);
    const withdrawal = await saved(f, goal.id, 'WITHDRAWAL', 30_000);
    const low = await at(f, goal.id, deposit.id).send({ amount: 29_999 }).expect(400);
    expect(low.body.error.details).toMatchObject({ reason: 'WITHDRAWN_ALREADY', min: 30_000 });
    const high = await at(f, goal.id, withdrawal.id).send({ amount: 100_001 }).expect(400);
    expect(high.body.error.details).toMatchObject({ reason: 'EXCEEDS_SAVED', saved: 100_000 });
    const all = await at(f, goal.id, withdrawal.id).send({ amount: 100_000 }).expect(200);
    expect(all.body.goal.savedAmount).toBe(0);
  });

  it('lets only one of two simultaneous corrections through when both would overdraw', async () => {
    const { f } = await setup();
    const goal = await made(f);
    await saved(f, goal.id, 'DEPOSIT', 100_000);
    const a = await saved(f, goal.id, 'WITHDRAWAL', 10_000);
    const b = await saved(f, goal.id, 'WITHDRAWAL', 20_000);
    const results = await Promise.all([
      at(f, goal.id, a.id).send({ amount: 80_000 }),
      at(f, goal.id, b.id).send({ amount: 85_000 }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 400]);
    const { body } = await f.auth(http.get(`/v1/goals/${goal.id}`)).expect(200);
    expect(body.goal.savedAmount).toBeGreaterThanOrEqual(0);
  });

  it('rejects empty, invalid, foreign and archived changes', async () => {
    const { f } = await setup();
    const goal = await made(f);
    const other = await made(f, { name: 'هدف تاني' });
    const entry = await saved(f, goal.id, 'DEPOSIT', 10_000);
    await at(f, goal.id, entry.id).send({}).expect(400);
    await at(f, goal.id, entry.id).send({ amount: 0 }).expect(400);
    await at(f, other.id, entry.id).send({ amount: 5 }).expect(404);
    const dollars = await f.account({ name: 'دولار', currency: 'USD' });
    await at(f, goal.id, entry.id).send({ accountId: dollars }).expect(400);

    const stranger = await setup('01033334444');
    const foreign = await stranger.f.account();
    await at(stranger.f, goal.id, entry.id).send({ amount: 5 }).expect(404);
    await at(f, goal.id, entry.id).send({ accountId: foreign }).expect(404);

    await f
      .auth(http.patch(`/v1/goals/${goal.id}`))
      .send({ archived: true })
      .expect(200);
    await at(f, goal.id, entry.id).send({ amount: 5 }).expect(400);
    expect((await db.goalContribution.findUniqueOrThrow({ where: { id: entry.id } })).amount).toBe(
      10_000n,
    );
  });
});
