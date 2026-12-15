import type supertest from 'supertest';

type Http = ReturnType<typeof supertest>;

interface AccountInput {
  name?: string;
  kind?: string;
  institution?: string;
  last4?: string;
  currency?: string;
  openingBalance?: number;
  excludeFromTotal?: boolean;
  creditLimit?: number;
  statementDay?: number;
  dueDay?: number;
  minPaymentPercent?: number;
}

/** Thin wrappers so each test reads as the story it checks. Amounts are piastres. */
export function finance(http: Http, bearer: string) {
  const auth = (request: supertest.Test) => request.set('Authorization', bearer);

  async function categoryId(key: string): Promise<string> {
    const response = await auth(http.get('/v1/categories')).expect(200);
    const found = (response.body.categories as { id: string; key: string | null }[]).find(
      (category) => category.key === key,
    );
    if (!found) throw new Error(`No category ${key}`);
    return found.id;
  }

  async function account(input: AccountInput = {}): Promise<string> {
    const response = await auth(http.post('/v1/accounts'))
      .send({ name: 'كاش', kind: 'CASH', ...input })
      .expect(201);
    return response.body.id as string;
  }

  const record = (body: Record<string, unknown>) => auth(http.post('/v1/transactions')).send(body);

  async function expense(accountId: string, amount: number, key = 'food', extra = {}) {
    const response = await record({
      type: 'EXPENSE',
      accountId,
      amount,
      categoryId: await categoryId(key),
      ...extra,
    }).expect(201);
    return response.body as { id: string };
  }

  async function income(accountId: string, amount: number, key = 'salary', extra = {}) {
    const response = await record({
      type: 'INCOME',
      accountId,
      amount,
      categoryId: await categoryId(key),
      ...extra,
    }).expect(201);
    return response.body as { id: string };
  }

  async function balance(accountId: string): Promise<number> {
    const response = await auth(http.get(`/v1/accounts/${accountId}`)).expect(200);
    return response.body.account.balance as number;
  }

  async function person(name = 'أحمد', extra: Record<string, unknown> = {}): Promise<string> {
    const response = await auth(http.post('/v1/people'))
      .send({ name, ...extra })
      .expect(201);
    return response.body.id as string;
  }

  const createDebt = (body: Record<string, unknown>) =>
    auth(http.post('/v1/debts')).send({ title: 'سلفة', amount: 100_000, ...body });

  async function debt(personId: string, body: Record<string, unknown> = {}) {
    const response = await createDebt({ personId, direction: 'LENT', ...body }).expect(201);
    return response.body as { id: string; remaining: number; status: string };
  }

  return { auth, categoryId, account, record, expense, income, balance, person, createDebt, debt };
}
