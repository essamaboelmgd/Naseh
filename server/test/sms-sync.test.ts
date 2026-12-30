import { describe, expect, it, onTestFinished } from 'vitest';
import { HOUR, MINUTE } from '../src/lib/time.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

const BANK = 'ADIB EG';
const transferIn = (amount: string) => `تم استلام تحويل بمبلغ ${amount} جنيه من أحمد م. إلى حسابك`;
const credited = (amount: string, balance: string) =>
  `تم إضافة مبلغ ${amount} جنيه لحسابك رقم ***1234 بواسطة أحمد محمد رصيدك الحالي ${balance} جنيه`;

async function setup() {
  const session = await signIn();
  const f = finance(http, session.bearer);
  const accountId = await f.account({ name: 'أبوظبي', kind: 'BANK', openingBalance: 1_000_000 });
  const sync = (messages: { sender?: string; text: string; receivedAt: Date }[]) =>
    f
      .auth(http.post('/v1/capture/sms/sync'))
      .send({
        messages: messages.map((m) => ({
          sender: m.sender ?? BANK,
          text: m.text,
          receivedAt: m.receivedAt.toISOString(),
        })),
      })
      .expect(200);
  return { session, f, accountId, sync };
}

/** Consent is backdated so the fixtures, a few hours old, fall after it. */
async function consent(userId: string, f: ReturnType<typeof finance>) {
  await f.auth(http.put('/v1/capture/sms/auto-record')).send({ enabled: true }).expect(200);
  await db.user.update({
    where: { id: userId },
    data: { smsAutoRecordAt: new Date(Date.now() - 6 * HOUR) },
  });
}

describe('bank message settings', () => {
  it('records consent time, clears it on off and limits senders by plan', async () => {
    await http.get('/v1/capture/sms/settings').expect(401);
    const { session, f, accountId } = await setup();
    const initial = await f.auth(http.get('/v1/capture/sms/settings')).expect(200);
    expect(initial.body).toMatchObject({ autoRecord: false, consentedAt: null, senders: [] });

    const on = await f
      .auth(http.put('/v1/capture/sms/auto-record'))
      .send({ enabled: true })
      .expect(200);
    expect(on.body.autoRecord).toBe(true);
    expect(Date.parse(on.body.consentedAt as string)).toBeGreaterThan(Date.now() - MINUTE);
    const again = await f
      .auth(http.put('/v1/capture/sms/auto-record'))
      .send({ enabled: true })
      .expect(200);
    expect(again.body.consentedAt).toBe(on.body.consentedAt);
    const off = await f
      .auth(http.put('/v1/capture/sms/auto-record'))
      .send({ enabled: false })
      .expect(200);
    expect(off.body).toMatchObject({ autoRecord: false, consentedAt: null });

    const added = await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: BANK, defaultAccountId: accountId })
      .expect(200);
    expect(added.body).toMatchObject({ sender: BANK, defaultAccountId: accountId });
    const same = await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: 'adib  eg' })
      .expect(200);
    expect(same.body.id).toBe(added.body.id);
    await db.subscription.deleteMany({ where: { userId: session.user.id } });
    await db.user.update({ where: { id: session.user.id }, data: { trialUsedAt: new Date() } });
    await f.auth(http.post('/v1/capture/sms/senders')).send({ sender: 'CIB' }).expect(200);
    const plan = await db.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    const limits = plan.limits as Record<string, number | boolean | null>;
    expect(limits.bankSenders).toBeNull();
    await db.plan.update({
      where: { code: 'FREE' },
      data: { limits: { ...limits, bankSenders: 2 } },
    });
    onTestFinished(async () => {
      await db.plan.update({ where: { code: 'FREE' }, data: { limits } });
    });
    await f.auth(http.post('/v1/capture/sms/senders')).send({ sender: 'NBE' }).expect(402);

    const cleared = await f
      .auth(http.patch(`/v1/capture/sms/senders/${added.body.id as string}`))
      .send({ defaultAccountId: null })
      .expect(200);
    expect(cleared.body.defaultAccountId).toBeNull();
    const other = await signIn('01112345678');
    await http
      .delete(`/v1/capture/sms/senders/${added.body.id as string}`)
      .set('Authorization', other.bearer)
      .expect(404);
    await f.auth(http.delete(`/v1/capture/sms/senders/${added.body.id as string}`)).expect(204);
    expect(await db.bankSender.count()).toBe(1);
  });
});

describe('bank message sync', () => {
  it('auto-records the ADIB pair once and keeps the balance from the second message', async () => {
    const { session, f, accountId, sync } = await setup();
    await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: BANK, defaultAccountId: accountId })
      .expect(200);
    await consent(session.user.id, f);
    const at = new Date(Date.now() - 3 * HOUR);
    const pair = [
      { text: transferIn('1,500.00'), receivedAt: at },
      { text: credited('1,500.00', '12,340.50'), receivedAt: new Date(at.getTime() + 2 * MINUTE) },
    ];

    const first = await sync(pair);
    expect(first.body).toMatchObject({ recorded: 1, pending: 0, duplicates: 1, ignored: 0 });
    expect(await f.balance(accountId)).toBe(1_150_000);
    const [row] = await db.captureCandidate.findMany();
    expect(row).toMatchObject({
      status: 'CONFIRMED',
      type: 'INCOME',
      amount: 150000n,
      balanceAfter: 1234050n,
      counterparty: 'أحمد م',
      accountId,
    });
    expect(row?.transactionId).not.toBeNull();

    const repeat = await sync(pair);
    expect(repeat.body).toMatchObject({ recorded: 0, pending: 0, duplicates: 2, ignored: 0 });
    expect(await db.transaction.count()).toBe(1);
    expect(await db.captureCandidate.count()).toBe(1);
    expect(await db.smsMessage.count()).toBe(2);
  });

  it('keeps two same-amount transfers two hours apart as two transactions', async () => {
    const { session, f, accountId, sync } = await setup();
    await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: BANK, defaultAccountId: accountId })
      .expect(200);
    await consent(session.user.id, f);
    const at = new Date(Date.now() - 4 * HOUR);
    const result = await sync([
      { text: transferIn('500'), receivedAt: at },
      { text: transferIn('500'), receivedAt: new Date(at.getTime() + 2 * HOUR) },
    ]);
    expect(result.body).toMatchObject({ recorded: 2, duplicates: 0 });
    expect(await f.balance(accountId)).toBe(1_100_000);
  });

  it('records two plain debits of the same amount within thirty minutes', async () => {
    const { session, f, accountId, sync } = await setup();
    await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: BANK, defaultAccountId: accountId })
      .expect(200);
    await consent(session.user.id, f);
    const at = new Date(Date.now() - 3 * HOUR);
    const result = await sync([
      { text: 'Debit card purchase of EGP 50.00 at SHOP', receivedAt: at },
      {
        text: 'Debit card purchase of EGP 50.00 at SHOP',
        receivedAt: new Date(at.getTime() + 5 * MINUTE),
      },
    ]);
    expect(result.body).toMatchObject({ recorded: 2, duplicates: 0 });
    expect(await db.transaction.count()).toBe(2);
    expect(await f.balance(accountId)).toBe(990_000);
  });

  it('stages for review when auto-record is off, the sender has no account or the message is old', async () => {
    const { session, f, accountId, sync } = await setup();
    await f.auth(http.post('/v1/capture/sms/senders')).send({ sender: BANK }).expect(200);
    const at = new Date(Date.now() - 2 * HOUR);
    const off = await sync([{ text: transferIn('100'), receivedAt: at }]);
    expect(off.body).toMatchObject({ recorded: 0, pending: 1, pendingTotal: 1 });

    await consent(session.user.id, f);
    const noAccount = await sync([{ text: transferIn('200'), receivedAt: at }]);
    expect(noAccount.body).toMatchObject({ recorded: 0, pending: 1, pendingTotal: 2 });

    await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: BANK, defaultAccountId: accountId })
      .expect(200);
    const beforeConsent = await sync([
      { text: transferIn('300'), receivedAt: new Date(Date.now() - 10 * HOUR) },
    ]);
    expect(beforeConsent.body).toMatchObject({ recorded: 0, pending: 1, pendingTotal: 3 });
    expect(await f.balance(accountId)).toBe(1_000_000);
    const pending = await f.auth(http.get('/v1/capture?source=SMS')).expect(200);
    expect(pending.body.items).toHaveLength(3);
  });

  it('ignores unregistered senders and unclear messages without merging an unrelated manual transaction', async () => {
    const { session, f, accountId, sync } = await setup();
    await f
      .auth(http.post('/v1/capture/sms/senders'))
      .send({ sender: BANK, defaultAccountId: accountId })
      .expect(200);
    await consent(session.user.id, f);
    const at = new Date(Date.now() - HOUR);
    await f.expense(accountId, 24575, 'food', {
      occurredAt: new Date(at.getTime() - 5 * MINUTE).toISOString(),
    });
    const result = await sync([
      { sender: 'Vodafone', text: transferIn('100'), receivedAt: at },
      { text: 'Your OTP is 123456', receivedAt: at },
      {
        text: 'Debit card purchase of EGP 245.75 at CITY MARKET. Avl Bal EGP 8,120.00',
        receivedAt: at,
      },
    ]);
    expect(result.body).toMatchObject({ ignored: 2, duplicates: 0, recorded: 1, pending: 0 });
    expect(await db.transaction.count()).toBe(2);
    expect(await f.balance(accountId)).toBe(1_000_000 - 2 * 24575);
  });

  it('rejects oversized batches', async () => {
    const { f } = await setup();
    const message = { sender: BANK, text: 'x', receivedAt: new Date().toISOString() };
    await f
      .auth(http.post('/v1/capture/sms/sync'))
      .send({ messages: Array.from({ length: 201 }, () => message) })
      .expect(400);
  });
});
