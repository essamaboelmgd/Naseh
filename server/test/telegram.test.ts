import supertest from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createTelegramService } from '../src/modules/telegram/telegram.service.js';
import { sha256 } from '../src/lib/crypto.js';
import { useTestApp } from './harness.js';
import { finance } from './finance-helpers.js';

const config = {
  TELEGRAM_BOT_TOKEN: '123:example_token',
  TELEGRAM_WEBHOOK_SECRET: 's'.repeat(32),
  TELEGRAM_BOT_USERNAME: 'example_naseh_bot',
};
const { db, container, signIn, http } = useTestApp();
const send = vi.fn<(chatId: string, text: string) => Promise<void>>().mockResolvedValue();
const telegram = createTelegramService(
  db,
  container.plan,
  container.transactions,
  container,
  config,
  send,
);
const api = supertest(createApp({ ...container, telegram }).app);
const message = (text: string, id = 1234, type = 'private') => ({
  message: { chat: { id, type }, from: { id, is_bot: false }, text },
});

describe('Telegram linking', () => {
  it('previews debt and repayment, scopes ownership and serializes confirmations and replays', async () => {
    const owner = await signIn();
    const other = await signIn('01112345678');
    const f = finance(http, owner.bearer);
    const cash = await f.account({ name: 'كاش', openingBalance: 100000 });
    await f.person('أحمد');
    const link = await telegram.linkCode(owner.user.id);
    const otherLink = await telegram.linkCode(other.user.id);
    await telegram.handle(message(`/start ${link.code}`));
    await telegram.handle(message(`/start ${otherLink.code}`, 5678));
    await telegram.handle(message('/debt lent | أحمد | ٢٠٠٫٥٠ | كاش | سلفة'));
    const action = await db.telegramAction.findFirstOrThrow({ where: { userId: owner.user.id } });
    expect(await f.balance(cash)).toBe(100000);
    expect(await db.debt.count()).toBe(0);
    await telegram.handle(message(`/confirm ${action.id}`, 5678));
    expect(await db.debt.count()).toBe(0);
    await Promise.all([1, 2, 3].map(() => telegram.handle(message(`/confirm ${action.id}`))));
    const debt = await db.debt.findFirstOrThrow({ where: { userId: owner.user.id } });
    expect(debt).toMatchObject({ amount: 20050n, direction: 'LENT' });
    expect(await db.debt.count()).toBe(1);
    expect(await f.balance(cash)).toBe(79950);
    await telegram.handle(message(`/repay ${debt.id} | 50 | كاش`));
    await telegram.handle(message(`/repay ${debt.id} | 50 | كاش`));
    const repayments = await db.telegramAction.findMany({
      where: { userId: owner.user.id, kind: 'REPAY' },
    });
    expect(repayments).toHaveLength(2);
    await Promise.all(repayments.map((r) => telegram.handle(message(`/confirm ${r.id}`))));
    expect(await db.debtPayment.count()).toBe(1);
    expect(await f.balance(cash)).toBe(84950);
    await Promise.all(repayments.map((r) => telegram.handle(message(`/confirm ${r.id}`))));
    expect(await db.debtPayment.count()).toBe(1);
  });

  it('rejects changed or foreign debt targets and expired previews', async () => {
    const owner = await signIn();
    const other = await signIn('01112345678');
    const f = finance(http, owner.bearer);
    const otherFinance = finance(http, other.bearer);
    const person = await f.person();
    const debt = await f.debt(person);
    const foreign = await otherFinance.debt(await otherFinance.person());
    const link = await telegram.linkCode(owner.user.id);
    await telegram.handle(message(`/start ${link.code}`));
    await telegram.handle(message(`/repay ${foreign.id} | 10 | -`));
    expect(await db.telegramAction.count()).toBe(0);
    await telegram.handle(message(`/repay ${debt.id} | 10 | -`));
    const action = await db.telegramAction.findFirstOrThrow();
    await db.telegramAction.update({ where: { id: action.id }, data: { expiresAt: new Date(0) } });
    await telegram.handle(message(`/confirm ${action.id}`));
    expect(await db.debtPayment.count()).toBe(0);
    await telegram.handle(message(`/repay ${debt.id} | 10 | -`));
    const fresh = await db.telegramAction.findFirstOrThrow({
      where: { confirmedAt: null, expiresAt: { gt: new Date() } },
    });
    await db.debt.update({ where: { id: debt.id }, data: { title: 'تعديل' } });
    await telegram.handle(message(`/confirm ${fresh.id}`));
    expect(await db.debtPayment.count()).toBe(0);
  });

  it('previews tasks and appointments, protects undo and never recreates on replay', async () => {
    const owner = await signIn();
    const link = await telegram.linkCode(owner.user.id);
    await telegram.handle(message(`/start ${link.code}`));
    await telegram.handle(message('/appointment موعد البنك | invalid'));
    expect(await db.telegramAction.count()).toBe(0);
    await telegram.handle(message('/task مراجعة الحساب'));
    const task = await db.telegramAction.findFirstOrThrow();
    expect(await db.task.count()).toBe(0);
    await Promise.all([1, 2].map(() => telegram.handle(message(`/confirm ${task.id}`))));
    expect(await db.task.count()).toBe(1);
    await telegram.handle(message(`/undo ${task.id}`));
    expect(await db.task.count()).toBe(0);
    await telegram.handle(message(`/confirm ${task.id}`));
    expect(await db.task.count()).toBe(0);
    await telegram.handle(message('/appointment موعد البنك | 2027-01-15T10:00:00+02:00'));
    const appointment = await db.telegramAction.findFirstOrThrow({ where: { confirmedAt: null } });
    await telegram.handle(message(`/confirm ${appointment.id}`));
    const row = await db.task.findFirstOrThrow();
    expect(row).toMatchObject({ kind: 'APPOINTMENT', dueAt: new Date('2027-01-15T08:00:00Z') });
    await container.organizer.update(owner.user.id, row.id, { completed: true });
    await telegram.handle(message(`/undo ${appointment.id}`));
    expect(await db.task.count()).toBe(1);
  });

  it('previews expenses and confirms once for the linked owner only', async () => {
    send.mockClear();
    const owner = await signIn();
    const other = await signIn('01112345678');
    const f = finance(http, owner.bearer);
    await f.account({ name: 'كاش', openingBalance: 100000 });
    const ownerLink = await telegram.linkCode(owner.user.id);
    const otherLink = await telegram.linkCode(other.user.id);
    await telegram.handle(message(`/start ${ownerLink.code}`));
    await telegram.handle(message(`/start ${otherLink.code}`, 5678));
    await telegram.handle(message('قهوة ٦٥٫٥٠ كاش'));
    const draft = await db.telegramDraft.findFirstOrThrow({ where: { userId: owner.user.id } });
    expect(draft.amount).toBe(6550n);
    expect(await db.transaction.count()).toBe(0);
    await telegram.handle(message(`/confirm ${draft.id}`, 5678));
    expect(await db.transaction.count()).toBe(0);
    await Promise.all([
      telegram.handle(message(`/confirm ${draft.id}`)),
      telegram.handle(message(`/confirm ${draft.id}`)),
    ]);
    expect(await db.transaction.findMany()).toMatchObject([
      { userId: owner.user.id, amount: 6550n },
    ]);
    await telegram.handle(message(`/undo ${draft.id}`, 5678));
    expect(await db.transaction.count()).toBe(1);
    await telegram.handle(message(`/undo ${draft.id}`));
    expect(await db.transaction.count()).toBe(0);
    await telegram.handle(message('مرتب 12000 كاش'));
    const income = await db.telegramDraft.findFirstOrThrow({ where: { userId: owner.user.id } });
    await telegram.handle(message(`/confirm ${income.id}`));
    expect(await db.transaction.findFirst()).toMatchObject({ type: 'INCOME', amount: 1200000n });
    await db.transaction.updateMany({
      where: { userId: owner.user.id },
      data: { title: 'Edited' },
    });
    await telegram.handle(message(`/undo ${income.id}`));
    expect(await db.transaction.count()).toBe(1);
  });

  it('sends an opted-in daily summary at most once per Cairo day', async () => {
    const owner = await signIn();
    const link = await telegram.linkCode(owner.user.id);
    await telegram.handle(message(`/start ${link.code}`));
    const morning = new Date('2026-12-19T07:00:00Z');
    expect(await telegram.sendDaily(morning)).toEqual({ sent: 0, failed: 0 });
    await telegram.handle(message('/daily on'));
    send.mockClear();
    expect(await telegram.sendDaily(morning)).toEqual({ sent: 1, failed: 0 });
    expect(await telegram.sendDaily(morning)).toEqual({ sent: 0, failed: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    await telegram.handle(message('/daily off'));
    expect(await telegram.sendDaily(new Date('2026-12-20T07:00:00Z'))).toEqual({
      sent: 0,
      failed: 0,
    });
  });

  it('quotes transfer fees, confirms and undoes the transfer without duplicate movements', async () => {
    const owner = await signIn();
    const f = finance(http, owner.bearer);
    await f.account({
      name: 'إنستاباي',
      kind: 'WALLET',
      institution: 'instapay',
      openingBalance: 300000,
    });
    await f.account({ name: 'كاش' });
    const link = await telegram.linkCode(owner.user.id);
    await telegram.handle(message(`/start ${link.code}`));
    await telegram.handle(message('/transfer 2000 | إنستاباي | كاش'));
    const draft = await db.telegramDraft.findFirstOrThrow({ where: { userId: owner.user.id } });
    expect(draft).toMatchObject({ type: 'TRANSFER', amount: 200000n, fee: 200n });
    expect(await db.transaction.count()).toBe(0);
    await telegram.handle(message(`/confirm ${draft.id}`));
    expect(await db.transaction.findFirst()).toMatchObject({ type: 'TRANSFER', fee: 200n });
    await telegram.handle(message(`/undo ${draft.id}`));
    expect(await db.transaction.count()).toBe(0);
  });

  it('disables linking without configuration and requires authentication', async () => {
    const session = await signIn();
    await http.get('/v1/telegram').expect(401);
    const status = await http.get('/v1/telegram').set('Authorization', session.bearer).expect(200);
    expect(status.body).toEqual({ configured: false, linked: false, username: null });
    await http.post('/v1/telegram/link-code').set('Authorization', session.bearer).expect(501);
    await api.post('/v1/telegram/webhook').send(message('/today')).expect(403);
  });

  it('links once with a private chat, returns only the owner summary, and unlinks', async () => {
    send.mockClear();
    const owner = await signIn();
    const other = await signIn('01112345678');
    const auth = (request: supertest.Test) => request.set('Authorization', owner.bearer);
    const link = await auth(api.post('/v1/telegram/link-code')).expect(200);
    const code = new URL(link.body.url as string).searchParams.get('start');
    if (!code) throw new Error('Missing link code');
    expect(
      await db.telegramConnection.findUnique({ where: { userId: owner.user.id } }),
    ).toMatchObject({ codeHash: sha256(code), chatId: null });
    const webhook = (body: object) =>
      api
        .post('/v1/telegram/webhook')
        .set('X-Telegram-Bot-Api-Secret-Token', config.TELEGRAM_WEBHOOK_SECRET)
        .send(body);
    await webhook(message(`/start ${code}`, 1234, 'group')).expect(200);
    expect(send).not.toHaveBeenCalled();
    await webhook(message(`/start ${code}`)).expect(200);
    expect(send).toHaveBeenLastCalledWith('1234', expect.stringContaining('تم ربط'));
    await webhook(message('/today')).expect(200);
    expect(send).toHaveBeenLastCalledWith('1234', expect.stringContaining('الصرف المتاح'));
    expect((await auth(api.get('/v1/telegram')).expect(200)).body.linked).toBe(true);
    expect(
      (await api.get('/v1/telegram').set('Authorization', other.bearer).expect(200)).body.linked,
    ).toBe(false);
    await webhook(message('/unlink')).expect(200);
    expect((await auth(api.get('/v1/telegram')).expect(200)).body.linked).toBe(false);
  });

  it('rejects expired codes and prevents a chat from taking over another account', async () => {
    const first = await signIn();
    const second = await signIn('01112345678');
    const firstLink = await telegram.linkCode(first.user.id);
    const secondLink = await telegram.linkCode(second.user.id);
    const code = (url: string) => new URL(url).searchParams.get('start');
    await telegram.handle(message(`/start ${code(firstLink.url)}`));
    await telegram.handle(message(`/start ${code(secondLink.url)}`));
    expect(
      await db.telegramConnection.findUnique({ where: { userId: second.user.id } }),
    ).toMatchObject({ chatId: null });
    await db.telegramConnection.update({
      where: { userId: second.user.id },
      data: { expiresAt: new Date(0) },
    });
    await telegram.handle(message(`/start ${code(secondLink.url)}`, 5678));
    expect(
      await db.telegramConnection.findUnique({ where: { userId: second.user.id } }),
    ).toMatchObject({ chatId: null });
  });
});
