import { describe, expect, it } from 'vitest';
import { localDate } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

const DAY_MS = 86_400_000;
const utc = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day);

/** The next `day` of a month on or after (or strictly after) a calendar day, as UTC midnight. */
function nextDay(from: number, day: number, strict: boolean) {
  const base = new Date(from);
  let candidate = utc(base.getUTCFullYear(), base.getUTCMonth() + 1, day);
  if (strict ? candidate <= from : candidate < from) {
    candidate = utc(base.getUTCFullYear(), base.getUTCMonth() + 2, day);
  }
  return candidate;
}

const key = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function setup() {
  const { bearer } = await signIn();
  const f = finance(http, bearer);
  const card = await f.account({
    name: 'فيزا',
    kind: 'CREDIT_CARD',
    creditLimit: 5_000_000,
    statementDay: 25,
    dueDay: 10,
  });
  return { f, card };
}

const summary = async (
  f: ReturnType<typeof finance>,
  id: string,
): Promise<Record<string, unknown>> =>
  (await f.auth(http.get(`/v1/accounts/${id}/card`)).expect(200)).body as Record<string, unknown>;

describe('credit card summary', () => {
  it('works out what is owed, the dates and the minimum payment', async () => {
    const { f, card } = await setup();
    const created = await f.auth(http.get(`/v1/accounts/${card}`)).expect(200);
    expect(created.body.account).toMatchObject({
      statementDay: 25,
      dueDay: 10,
      minPaymentPercent: 5,
    });

    const today = localDate(new Date());
    const todayMs = utc(today.year, today.month, today.day);
    const statement = nextDay(todayMs, 25, false);
    const due = nextDay(statement, 10, true);

    await f.expense(card, 1_000_000);
    expect(await summary(f, card)).toEqual({
      owed: 1_000_000,
      creditLimit: 5_000_000,
      available: 4_000_000,
      utilizationPercent: 20,
      statementDate: key(statement),
      dueDate: key(due),
      daysUntilDue: Math.round((due - todayMs) / DAY_MS),
      minimumPayment: 50_000,
    });
  });

  it('applies the minimum payment floor and the whole-balance cap', async () => {
    const { f, card } = await setup();
    expect((await summary(f, card)).minimumPayment).toBe(0);

    await f.expense(card, 5_000);
    expect((await summary(f, card)).minimumPayment).toBe(5_000);

    await f.expense(card, 95_000);
    expect((await summary(f, card)).minimumPayment).toBe(10_000);

    await f.income(card, 1_000_000, 'salary');
    const settled = await summary(f, card);
    expect(settled).toMatchObject({ owed: 0, minimumPayment: 0, available: 5_000_000 });
  });

  it('uses the chosen percentage and leaves unset dates empty', async () => {
    const { f } = await setup();
    const plain = await f.account({ kind: 'CREDIT_CARD', creditLimit: 100_000 });
    await f
      .auth(http.patch(`/v1/accounts/${plain}`))
      .send({ minPaymentPercent: 10 })
      .expect(200);
    await f.expense(plain, 400_000);

    expect(await summary(f, plain)).toMatchObject({
      owed: 400_000,
      available: -300_000,
      utilizationPercent: 400,
      statementDate: null,
      dueDate: null,
      daysUntilDue: null,
      minimumPayment: 40_000,
    });
  });

  it('rounds the minimum payment up to a whole piastre', async () => {
    const { f, card } = await setup();
    await f.expense(card, 200_001);
    expect((await summary(f, card)).minimumPayment).toBe(10_001);
  });
});

describe('card settings and restrictions', () => {
  it('refuses the summary for accounts that are not cards', async () => {
    const { f } = await setup();
    const cash = await f.account();
    const refused = await f.auth(http.get(`/v1/accounts/${cash}/card`)).expect(409);
    expect(refused.body.error.code).toBe('CONFLICT');
  });

  it('refuses statement settings on other kinds of account', async () => {
    const { f } = await setup();
    const created = await f
      .auth(http.post('/v1/accounts'))
      .send({ name: 'كاش', kind: 'CASH', statementDay: 5 })
      .expect(400);
    expect(created.body.error.details).toMatchObject({
      field: 'statementDay',
      reason: 'NOT_ALLOWED',
    });

    const cash = await f.account();
    const patched = await f
      .auth(http.patch(`/v1/accounts/${cash}`))
      .send({ dueDay: 12 })
      .expect(400);
    expect(patched.body.error.details).toMatchObject({ field: 'dueDay', reason: 'NOT_ALLOWED' });
    await f
      .auth(http.patch(`/v1/accounts/${cash}`))
      .send({ dueDay: null })
      .expect(200);
  });

  it('validates the days and the percentage', async () => {
    const { f, card } = await setup();
    for (const body of [{ statementDay: 0 }, { dueDay: 29 }, { minPaymentPercent: 0 }]) {
      await f
        .auth(http.patch(`/v1/accounts/${card}`))
        .send(body)
        .expect(400);
    }
  });

  it('defaults the percentage when an account becomes a card and clears it when it stops being one', async () => {
    const { f } = await setup();
    const bank = await f.account({ kind: 'BANK' });
    const asCard = await f
      .auth(http.patch(`/v1/accounts/${bank}`))
      .send({ kind: 'CREDIT_CARD', statementDay: 3 })
      .expect(200);
    expect(asCard.body).toMatchObject({ statementDay: 3, minPaymentPercent: 5 });

    const backToBank = await f
      .auth(http.patch(`/v1/accounts/${bank}`))
      .send({ kind: 'BANK' })
      .expect(200);
    expect(backToBank.body).toMatchObject({
      statementDay: null,
      dueDay: null,
      minPaymentPercent: null,
    });
  });

  it('keeps cards private to their owner', async () => {
    const { card } = await setup();
    const other = finance(http, (await signIn('01022222222')).bearer);
    await other.auth(http.get(`/v1/accounts/${card}/card`)).expect(404);
  });
});
