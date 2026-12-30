import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { describe, expect, it, vi } from 'vitest';
import { createAssistantService } from '../src/modules/assistant/assistant.service.js';
import { createGeminiProvider } from '../src/modules/assistant/gemini.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const ask = vi.fn<(request: unknown) => Promise<unknown>>();
const { http, db, signIn, container } = useTestApp({}, { assistant: { enabled: true, ask } });
const service = container.assistant;
const assistantHttp = http;
const input = { message: 'سجل ١٢٥ جنيه أكل', consent: true as const };

async function setup(premium = true) {
  const session = await signIn();
  if (premium)
    await http.post('/v1/subscription/trial').set('Authorization', session.bearer).expect(201);
  const f = finance(http, session.bearer);
  const accountId = await f.account({ openingBalance: 100000, name: 'Cash' });
  const categoryId = await f.categoryId('food');
  const transaction = {
    type: 'EXPENSE',
    accountId,
    categoryId,
    amount: 12500,
    currency: 'EGP',
    title: 'Food',
    occurredAt: new Date().toISOString(),
  };
  ask.mockReset().mockResolvedValue({ reply: 'راجع العملية', transaction });
  return { userId: session.user.id, bearer: session.bearer, f, accountId, transaction };
}

describe('Ask Naseh', () => {
  it('uses the dashboard aggregates and only retains or sends opted-in user history', async () => {
    const { userId, f, accountId, bearer } = await setup();
    await f.income(accountId, 500000);
    await f.expense(accountId, 20000);
    const other = await signIn('01112345678');
    await http.post('/v1/subscription/trial').set('Authorization', other.bearer).expect(201);
    const g = finance(http, other.bearer);
    const otherAccount = await g.account();
    await g.expense(otherAccount, 99999);
    const auth = (request: supertest.Test) => request.set('Authorization', bearer);
    await assistantHttp.get('/v1/assistant/context').expect(401);
    const context = (await auth(assistantHttp.get('/v1/assistant/context')).expect(200)).body;
    expect(context).toMatchObject({ currency: 'EGP', income: 500000, spending: 20000 });
    expect(context.safeToSpend).toMatchObject({
      availableToday: expect.any(Number),
      status: expect.any(String),
    });
    expect(ask).not.toHaveBeenCalled();
    ask.mockResolvedValue({ reply: 'Saved answer', transaction: null });
    await service.ask(other.user.id, {
      message: 'Other private question',
      consent: true,
      remember: true,
    });
    await service.ask(userId, { ...input, remember: true });
    await service.ask(userId, { message: 'Follow up', consent: true, remember: true });
    expect(ask.mock.lastCall?.[0]).toMatchObject({
      summary: { currency: 'EGP', income: 5000, spending: 200 },
      history: [{ message: input.message, reply: 'Saved answer' }],
    });
    await service.ask(userId, { message: 'Private transient question', consent: true });
    expect(ask.mock.lastCall?.[0]).toMatchObject({ history: [] });
    const chat = [
      { message: 'كم صرفت؟', reply: 'صرفت 200 ج.م.' },
      { message: 'وفين؟', reply: 'أغلبها على الأكل.' },
    ];
    await service.ask(userId, { message: 'والشهر اللي فات؟', consent: true, history: chat });
    expect(ask.mock.lastCall?.[0]).toMatchObject({ history: chat });
    await service.ask(userId, {
      message: 'Long chat',
      consent: true,
      history: Array.from({ length: 20 }, (_, i) => ({
        message: `q${i}`,
        reply: 'r'.repeat(1990),
      })),
    });
    const lastInput = ask.mock.lastCall?.[0] as { history: { message: string }[] } | undefined;
    const sent = lastInput?.history ?? [];
    expect(sent.length).toBeLessThan(20);
    expect(sent.at(-1)?.message).toBe('q19');
    const items = (await auth(assistantHttp.get('/v1/assistant/history')).expect(200)).body.items;
    expect(items.map((item: { message: string }) => item.message)).toEqual([
      input.message,
      'Follow up',
    ]);
    expect(await db.assistantQuestion.count({ where: { userId, message: null } })).toBe(3);
    await auth(assistantHttp.delete('/v1/assistant/history')).expect(204);
    expect(await service.history(userId)).toEqual({ items: [] });
    expect((await service.history(other.user.id)).items).toHaveLength(1);
    expect(await db.assistantQuestion.count({ where: { userId } })).toBe(5);
  });
  it('requires authenticated explicit consent and ignores arbitrary confirm payloads', async () => {
    const { userId, transaction, bearer } = await setup();
    const auth = (request: supertest.Test) => request.set('Authorization', bearer);
    await assistantHttp.post('/v1/assistant/ask').send(input).expect(401);
    await auth(assistantHttp.post('/v1/assistant/ask'))
      .send({ message: input.message })
      .expect(400);
    expect(ask).not.toHaveBeenCalled();
    const response = await auth(assistantHttp.post('/v1/assistant/ask')).send(input).expect(200);
    const id = response.body.action.id as string;
    const confirmed = await auth(assistantHttp.post('/v1/assistant/' + id + '/confirm'))
      .send({ amount: 1, type: 'TRANSFER', accountId: crypto.randomUUID() })
      .expect(200);
    expect(confirmed.body.transaction).toEqual(transaction);
    expect(await db.transaction.findFirst({ where: { userId } })).toMatchObject({ amount: 12500n });
    await auth(assistantHttp.post('/v1/assistant/' + id + '/undo')).expect(200);
    expect(await db.transaction.count()).toBe(0);
  });
  it('scopes minimized context and confirms and undoes concurrently exactly once', async () => {
    const { userId, f, accountId, transaction } = await setup();
    const other = await signIn('01112345678');
    const g = finance(http, other.bearer);
    const foreign = await g.account({ openingBalance: 98765, name: 'Private other account' });
    await expect(service.ask(userId, { ...input, consent: false as true })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    expect(ask).not.toHaveBeenCalled();
    const result = await service.ask(userId, input);
    expect(result.action?.transaction).toEqual(transaction);
    expect(result.action?.status).toBe('PENDING');
    const context = ask.mock.calls[0]?.[0];
    expect(context).toMatchObject({
      message: input.message,
      accounts: [{ id: accountId, name: 'Cash', currency: 'EGP' }],
    });
    expect(JSON.stringify(context)).not.toContain(foreign);
    expect(JSON.stringify(context)).not.toContain('openingBalance');
    expect(JSON.stringify(context)).not.toContain('phone');
    expect(await f.balance(accountId)).toBe(100000);
    const id = result.action!.id;
    await expect(service.confirm(other.user.id, id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(service.undo(other.user.id, id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(service.undo(userId, id)).rejects.toMatchObject({ code: 'CONFLICT' });
    const [a, b] = await Promise.all([service.confirm(userId, id), service.confirm(userId, id)]);
    expect(a.transactionId).toBe(b.transactionId);
    expect(await f.balance(accountId)).toBe(87500);
    const undos = await Promise.all([service.undo(userId, id), service.undo(userId, id)]);
    expect(undos.every((action) => action.status === 'UNDONE')).toBe(true);
    expect(await f.balance(accountId)).toBe(100000);
    await expect(service.confirm(userId, id)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(await db.transaction.count()).toBe(0);
  });

  it('rejects invented or unsupported actions and refuses to undo edits or refunds', async () => {
    const { userId, transaction, f } = await setup();
    for (const bad of [
      { ...transaction, amount: 1.5 },
      { ...transaction, type: 'TRANSFER' },
      { ...transaction, accountId: crypto.randomUUID() },
      { ...transaction, excludeFromStats: true },
      { ...transaction, currency: 'USD' },
    ]) {
      ask.mockResolvedValueOnce({ reply: 'bad', transaction: bad });
      await expect(service.ask(userId, input)).rejects.toMatchObject({ code: 'INTERNAL' });
    }
    ask.mockRejectedValueOnce(new Error('provider down'));
    await expect(service.ask(userId, input)).rejects.toMatchObject({ code: 'INTERNAL' });
    expect(await db.assistantQuestion.count({ where: { userId } })).toBe(0);
    const a = (await service.ask(userId, input)).action!;
    const confirmed = await service.confirm(userId, a.id);
    await db.transaction.update({
      where: { id: confirmed.transactionId! },
      data: { title: 'Edited' },
    });
    await expect(service.undo(userId, a.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    const b = (await service.ask(userId, input)).action!;
    const second = await service.confirm(userId, b.id);
    await f
      .auth(http.post('/v1/transactions/' + second.transactionId! + '/refund'))
      .send({ amount: 100 })
      .expect(201);
    await expect(service.undo(userId, b.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(await db.transaction.count()).toBe(3);
  });

  it('keeps Ask Naseh Premium-only and does not store prompts or text replies', async () => {
    const { userId, bearer } = await setup(false);
    ask.mockResolvedValue({ reply: 'General advice', transaction: null });
    const disabled = createAssistantService(
      db,
      container.transactions,
      createGeminiProvider(),
      container.dashboard,
    );
    await expect(disabled.ask(userId, input)).rejects.toMatchObject({
      code: 'PLAN_LIMIT_REACHED',
      details: { limit: 'aiQuestionsPerMonth', max: 0 },
    });
    const disabledHttp = supertest(createApp({ ...container, assistant: disabled }).app);
    const freeResponse = await disabledHttp
      .post('/v1/assistant/ask')
      .set('Authorization', bearer)
      .send(input)
      .expect(402);
    expect(freeResponse.body.error.code).toBe('PLAN_LIMIT_REACHED');
    await expect(service.ask(userId, input)).rejects.toMatchObject({ code: 'PLAN_LIMIT_REACHED' });
    expect(ask).not.toHaveBeenCalled();
    await http.post('/v1/subscription/trial').set('Authorization', bearer).expect(201);
    await Promise.all(Array.from({ length: 10 }, () => service.ask(userId, input)));
    await service.ask(userId, input);
    expect(ask).toHaveBeenCalledTimes(11);
    const rows = await db.assistantQuestion.findMany({ where: { userId } });
    expect(rows).toHaveLength(11);
    expect(rows.every((row) => row.proposal === null && row.status === null)).toBe(true);
    await expect(disabled.ask(userId, input)).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
    expect(await disabled.context(userId)).toMatchObject({ enabled: false });
    const context = await disabledHttp
      .get('/v1/assistant/context')
      .set('Authorization', bearer)
      .expect(200);
    expect(context.body.enabled).toBe(false);
    await disabledHttp
      .post('/v1/assistant/ask')
      .set('Authorization', bearer)
      .send(input)
      .expect(501);
  });

  it('expires a staged action and validates account availability again', async () => {
    const { userId, accountId } = await setup();
    const a = (await service.ask(userId, input)).action!;
    await db.assistantQuestion.update({ where: { id: a.id }, data: { createdAt: new Date(0) } });
    await expect(service.confirm(userId, a.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    const b = (await service.ask(userId, input)).action!;
    await db.account.update({ where: { id: accountId }, data: { archivedAt: new Date() } });
    await expect(service.confirm(userId, b.id)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    expect(await db.transaction.count()).toBe(0);
  });
});

describe('Gemini transport', () => {
  it('uses the configured model and header key, parses structured output and rejects incomplete responses', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const provider = createGeminiProvider('test-placeholder', 'gemini-test');
    const request = {
      message: 'Hello',
      now: new Date().toISOString(),
      today: '2026-12-23',
      accounts: [],
      categories: [],
      history: [],
      summary: {
        currency: 'EGP',
        from: '2026-12-01',
        to: '2026-12-31',
        income: 0,
        spending: 0,
        net: 0,
        previousSpending: 0,
        availableToday: 0,
        dailyAllowance: 0,
        safeToSpend: 'no income recorded for this period yet' as const,
        topCategories: [],
      },
    };
    const reply = { reply: 'Hello', transaction: null };
    try {
      fetchMock.mockResolvedValueOnce(
        Response.json({
          candidates: [
            { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(reply) }] } },
          ],
        }),
      );
      await expect(provider.ask(request)).resolves.toEqual(reply);
      const [url, options] = fetchMock.mock.calls[0]!;
      expect(url).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent',
      );
      expect(options?.headers).toMatchObject({ 'x-goog-api-key': 'test-placeholder' });
      expect(typeof options?.body).toBe('string');
      expect(JSON.parse(options?.body as string)).toMatchObject({
        generationConfig: { responseMimeType: 'application/json' },
      });
      fetchMock.mockResolvedValueOnce(
        Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] }),
      );
      await expect(provider.ask(request)).rejects.toThrow('Gemini response incomplete');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
