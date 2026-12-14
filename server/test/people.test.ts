import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

async function setup() {
  const { bearer } = await signIn();
  return finance(http, bearer);
}

describe('people', () => {
  it('creates a person, normalizes the phone and rejects bad numbers', async () => {
    const f = await setup();
    const created = await f
      .auth(http.post('/v1/people'))
      .send({ name: 'محمود', phone: '01012345678', note: 'زميل', aliases: ['مودي', 'مودي'] })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'محمود',
      phone: '+201012345678',
      aliases: ['مودي'],
      archived: false,
      debtCount: 0,
      balance: { lent: 0, borrowed: 0, net: 0, otherCurrencies: [] },
    });

    const bad = await f.auth(http.post('/v1/people')).send({ name: 'سامي', phone: '123' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details).toMatchObject({ field: 'phone', reason: 'INVALID' });
    await f.auth(http.post('/v1/people')).send({ name: 'س' }).expect(400);
  });

  it('finds people by name or alias, ignoring spelling variants, and hides archived ones', async () => {
    const f = await setup();
    const ahmed = await f.person('أحمد علي', { aliases: ['حودة'] });
    await f.person('منى');
    const found = (q: string, extra = '') =>
      f.auth(http.get(`/v1/people?q=${encodeURIComponent(q)}${extra}`)).expect(200);

    expect((await found('احمد')).body.people.map((p: { id: string }) => p.id)).toEqual([ahmed]);
    expect((await found('حود')).body.people).toHaveLength(1);
    expect((await found('MONA')).body.people).toHaveLength(0);
    expect((await f.auth(http.get('/v1/people')).expect(200)).body.people).toHaveLength(2);

    await f
      .auth(http.patch(`/v1/people/${ahmed}`))
      .send({ archived: true })
      .expect(200);
    expect((await f.auth(http.get('/v1/people')).expect(200)).body.people).toHaveLength(1);
    const all = await f.auth(http.get('/v1/people?includeArchived=true')).expect(200);
    expect(all.body.people).toHaveLength(2);
  });

  it('replaces aliases and edits fields', async () => {
    const f = await setup();
    const id = await f.person('سارة', { aliases: ['سو'] });
    const updated = await f
      .auth(http.patch(`/v1/people/${id}`))
      .send({ aliases: ['سوسو', 'سارة'], note: null, phone: '01112345678' })
      .expect(200);
    expect(updated.body.aliases).toEqual(['سوسو']);
    expect(updated.body.phone).toBe('+201112345678');
    expect(updated.body.note).toBeNull();
  });

  it('shows what is lent and borrowed, in EGP and other currencies', async () => {
    const f = await setup();
    const id = await f.person();
    await f.debt(id, { amount: 100_000 });
    await f.debt(id, { direction: 'BORROWED', amount: 30_000 });
    await f.debt(id, { amount: 5_000, currency: 'USD' });
    const person = await f.auth(http.get(`/v1/people/${id}`)).expect(200);
    expect(person.body.balance).toMatchObject({
      lent: 100_000,
      borrowed: 30_000,
      net: 70_000,
      otherCurrencies: [{ currency: 'USD', lent: 5_000, borrowed: 0, net: 5_000 }],
    });
    expect(person.body.debtCount).toBe(3);
  });

  it('refuses to delete a person with debts and deletes one without', async () => {
    const f = await setup();
    const withDebt = await f.person('أ ب');
    await f.debt(withDebt);
    const refused = await f.auth(http.delete(`/v1/people/${withDebt}`)).expect(409);
    expect(refused.body.error.details).toMatchObject({ reason: 'HAS_DEBTS' });

    const free = await f.person('ج د');
    await f.auth(http.delete(`/v1/people/${free}`)).expect(204);
    await f.auth(http.get(`/v1/people/${free}`)).expect(404);
  });

  it('merges one person into another with debts, aliases and the old name', async () => {
    const f = await setup();
    const keep = await f.person('محمد أحمد', { aliases: ['حودة'] });
    const duplicate = await f.person('مودي', { aliases: ['حودة', 'محمد'] });
    const debt = await f.debt(duplicate, { amount: 40_000 });
    await f.debt(keep, { amount: 10_000 });

    await f
      .auth(http.post(`/v1/people/${keep}/merge`))
      .send({ intoId: keep })
      .expect(400);
    const merged = await f
      .auth(http.post(`/v1/people/${duplicate}/merge`))
      .send({ intoId: keep })
      .expect(200);
    expect(merged.body.id).toBe(keep);
    expect(merged.body.aliases.sort()).toEqual(['حودة', 'محمد', 'مودي'].sort());
    expect(merged.body.balance.lent).toBe(50_000);
    expect(merged.body.debtCount).toBe(2);

    await f.auth(http.get(`/v1/people/${duplicate}`)).expect(404);
    const moved = await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(200);
    expect(moved.body.person.id).toBe(keep);
  });

  it('keeps people private to their owner', async () => {
    const f = await setup();
    const id = await f.person();
    const other = finance(http, (await signIn('01055555555')).bearer);
    await other.auth(http.get(`/v1/people/${id}`)).expect(404);
    await other.auth(http.delete(`/v1/people/${id}`)).expect(404);
    expect((await other.auth(http.get('/v1/people')).expect(200)).body.people).toEqual([]);
  });

  it('builds a statement with a running balance across debts and payments', async () => {
    const f = await setup();
    const id = await f.person();
    const lent = await f.debt(id, { amount: 100_000, title: 'سلفة', occurredAt: daysAgo(10) });
    await f
      .auth(http.post(`/v1/debts/${lent.id}/payments`))
      .send({ amount: 40_000, occurredAt: daysAgo(5) })
      .expect(201);
    await f.debt(id, {
      direction: 'BORROWED',
      amount: 20_000,
      title: 'استلفت',
      occurredAt: daysAgo(2),
    });

    const statement = await f.auth(http.get(`/v1/people/${id}/statement`)).expect(200);
    expect(statement.body.person.id).toBe(id);
    const [egp] = statement.body.currencies;
    expect(egp.currency).toBe('EGP');
    expect(
      egp.entries.map((e: Record<string, unknown>) => [
        e.kind,
        e.direction,
        e.amount,
        e.runningBalance,
      ]),
    ).toEqual([
      ['DEBT', 'LENT', 100_000, 100_000],
      ['PAYMENT', 'LENT', 40_000, 60_000],
      ['DEBT', 'BORROWED', 20_000, 40_000],
    ]);
    expect(egp.totals).toEqual({
      lent: 100_000,
      borrowed: 20_000,
      receivedBack: 40_000,
      paidBack: 0,
      balance: 40_000,
    });
  });
});

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}
