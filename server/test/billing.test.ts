import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTestApp } from './harness.js';

const { http, db, signIn, signInAsAdmin } = useTestApp();
const DAY = 86_400_000;

let user: Awaited<ReturnType<typeof signIn>>;
let admin: Awaited<ReturnType<typeof signInAsAdmin>>;
let methodId: string;

const as = (who: { bearer: string }) => ({
  get: (path: string) => http.get(`/v1${path}`).set('Authorization', who.bearer),
  post: (path: string, body: object = {}) =>
    http.post(`/v1${path}`).set('Authorization', who.bearer).send(body),
  patch: (path: string, body: object) =>
    http.patch(`/v1${path}`).set('Authorization', who.bearer).send(body),
  put: (path: string, body: object) =>
    http.put(`/v1${path}`).set('Authorization', who.bearer).send(body),
  delete: (path: string) => http.delete(`/v1${path}`).set('Authorization', who.bearer),
});

const placeBody = (extra: object = {}) => ({
  planCode: 'PREMIUM',
  term: 'MONTH',
  methodId,
  reference: '01012345678',
  expectedAmount: 7900,
  ...extra,
});

const daysLeft = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);
const planOf = async (who: { bearer: string }) =>
  (await as(who).get('/subscription').expect(200)).body as {
    planCode: string;
    source: string;
    currentPeriodEnd: string;
  };

beforeEach(async () => {
  await db.$executeRawUnsafe(
    'TRUNCATE "SubscriptionOrder", "PromoRedemption", "PromoCode", "OfferClaim", "Offer", "BillingMethod", "WaitlistEntry" CASCADE',
  );
  await db.plan.deleteMany({ where: { code: { startsWith: 'PLAN_' } } });
  user = await signIn('01012345678');
  admin = await signInAsAdmin();
  const saved = await as(admin)
    .put('/admin/payment-methods', { methods: [{ name: 'InstaPay', account: 'naseh@instapay' }] })
    .expect(200);
  methodId = saved.body.methods[0].id as string;
});

describe('subscription requests', () => {
  it('gives the plan only after an admin approves', async () => {
    const order = await as(user).post('/billing/orders', placeBody()).expect(201);
    expect(order.body).toMatchObject({ status: 'PENDING', amount: 7900, days: 30 });
    expect((await planOf(user)).planCode).toBe('FREE');

    const approved = await as(admin).post(`/admin/orders/${order.body.id}/approve`).expect(200);
    expect(approved.body.status).toBe('APPROVED');
    const plan = await planOf(user);
    expect(plan).toMatchObject({ planCode: 'PREMIUM', source: 'PAYMENT' });
    expect(daysLeft(plan.currentPeriodEnd)).toBe(30);
    const notes = await as(user).get('/notifications').expect(200);
    expect(notes.body.items.map((item: { title: string }) => item.title)).toContain(
      'اشتراكك اتفعّل',
    );
  });

  it('approves once when two admins press together', async () => {
    const order = await as(user).post('/billing/orders', placeBody()).expect(201);
    const results = await Promise.all(
      [1, 2].map(() => as(admin).post(`/admin/orders/${order.body.id}/approve`)),
    );
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(30);
  });

  it('keeps one waiting request per person, even at the same moment', async () => {
    const results = await Promise.all([
      as(user).post('/billing/orders', placeBody()),
      as(user).post('/billing/orders', placeBody()),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  });

  it('refuses a price the person did not see', async () => {
    const response = await as(user)
      .post('/billing/orders', placeBody({ expectedAmount: 100 }))
      .expect(409);
    expect(response.body.error).toMatchObject({ code: 'PRICE_CHANGED', details: { amount: 7900 } });
  });

  it('asks how and from where the money was sent', async () => {
    await as(user)
      .post('/billing/orders', placeBody({ methodId: undefined }))
      .expect(400);
    await as(user)
      .post('/billing/orders', placeBody({ reference: undefined }))
      .expect(400);
  });

  it('adds paid days after the ones still running, and a refund takes back only its own', async () => {
    for (const note of ['الأول', 'التاني']) {
      const order = await as(user).post('/billing/orders', placeBody({ note })).expect(201);
      await as(admin).post(`/admin/orders/${order.body.id}/approve`).expect(200);
    }
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(60);
    const mine = await as(user).get('/billing/orders').expect(200);
    const refund = { reason: 'رجعت الفلوس', endSubscription: true };
    await as(admin).post(`/admin/orders/${mine.body.orders[1].id}/refund`, refund).expect(200);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(30);
    await as(admin).post(`/admin/orders/${mine.body.orders[1].id}/refund`, refund).expect(409);
    await as(admin).post(`/admin/orders/${mine.body.orders[0].id}/refund`, refund).expect(200);
    expect((await planOf(user)).planCode).toBe('FREE');
  });

  /** Moves everything the person bought into the past, as if [days] went by. */
  const passDays = (days: number) =>
    db.$executeRaw`
      UPDATE "Subscription" SET "createdAt" = "createdAt" - ${days} * INTERVAL '1 day',
        "currentPeriodEnd" = "currentPeriodEnd" - ${days} * INTERVAL '1 day'`;
  const buyMonth = async () => {
    const order = await as(user).post('/billing/orders', placeBody()).expect(201);
    await as(admin).post(`/admin/orders/${order.body.id}/approve`).expect(200);
    return order.body.id as string;
  };
  const refundWithDays = (id: string) =>
    as(admin)
      .post(`/admin/orders/${id}/refund`, { reason: 'رجعت الفلوس', endSubscription: true })
      .expect(200);

  it('takes back only the days of a refunded order that were not used yet', async () => {
    const first = await buyMonth();
    await buyMonth();
    await passDays(10);
    await refundWithDays(first);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(30);
  });

  it('leaves later paid days alone when the refunded order was fully used', async () => {
    const first = await buyMonth();
    await buyMonth();
    await passDays(40);
    await refundWithDays(first);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(20);
  });

  it('keeps the count right when a second order is refunded after the first', async () => {
    const [first, second] = [await buyMonth(), await buyMonth()];
    await buyMonth();
    await passDays(10);
    await refundWithDays(first);
    await passDays(25);
    await refundWithDays(second);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(30);
  });

  it('does not touch a plan that replaced the refunded one', async () => {
    const first = await buyMonth();
    const id = user.user.id;
    for (const planCode of ['FAMILY', 'PREMIUM'])
      await as(admin)
        .post('/admin/orders', { id: randomUUID(), userId: id, planCode, days: 30, amount: 100 })
        .expect((response) => { expect([200, 201]).toContain(response.status); });
    await refundWithDays(first);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(30);
  });

  it('is private to its owner and closed to regular users on the admin side', async () => {
    const other = await signIn('01055555555');
    const order = await as(user).post('/billing/orders', placeBody()).expect(201);
    await as(other).post(`/billing/orders/${order.body.id}/cancel`).expect(404);
    await as(user).post(`/admin/orders/${order.body.id}/approve`).expect(403);
    await as(user).post(`/billing/orders/${order.body.id}/cancel`).expect(200);
    await as(admin).post(`/admin/orders/${order.body.id}/approve`).expect(409);
  });

  it('flags a payment reference sent from two accounts', async () => {
    const other = await signIn('01055555555');
    await as(user).post('/billing/orders', placeBody()).expect(201);
    await as(other).post('/billing/orders', placeBody()).expect(201);
    const list = await as(admin).get('/admin/orders?status=PENDING').expect(200);
    expect(list.body.counts.PENDING).toBe(2);
    expect(
      list.body.items.every((item: { referenceReused: boolean }) => item.referenceReused),
    ).toBe(true);
  });
});

describe('a deleted account', () => {
  it('leaves the money it paid in the books and nothing that names the person', async () => {
    const paid = await as(user)
      .post('/billing/orders', placeBody({ note: 'منى' }))
      .expect(201);
    await as(admin).post(`/admin/orders/${paid.body.id}/approve`).expect(200);
    await as(user).post('/billing/orders', placeBody()).expect(201);

    await as(user).delete('/me').send({ confirmation: 'DELETE' }).expect(204);

    const orders = await db.subscriptionOrder.findMany();
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      id: paid.body.id,
      amount: 7900,
      userId: null,
      reference: null,
      note: null,
    });
    const listed = await as(admin).get('/admin/orders?status=APPROVED').expect(200);
    expect(listed.body.items[0].user).toBeNull();
    await as(admin)
      .post(`/admin/orders/${paid.body.id}/refund`, { reason: 'طلب', endSubscription: true })
      .expect(200);
  });
});

describe('custom charge', () => {
  it('starts any length at any price once, however often it is sent', async () => {
    const body = {
      id: randomUUID(),
      userId: user.user.id,
      planCode: 'PREMIUM',
      days: 45,
      amount: 5000,
      note: 'صاحب عصام',
    };
    await as(admin).post('/admin/orders', body).expect(201);
    await as(admin).post('/admin/orders', body).expect(201);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(45);
    expect(await db.subscriptionOrder.count()).toBe(1);
    expect(await db.auditLog.count({ where: { action: 'order.charge' } })).toBe(1);
  });

  it('records a gift as money not received', async () => {
    await as(admin)
      .post('/admin/orders', {
        id: randomUUID(),
        userId: user.user.id,
        planCode: 'PREMIUM',
        days: 7,
        amount: 0,
      })
      .expect(201);
    expect((await planOf(user)).source).toBe('ADMIN');
  });
});

describe('codes', () => {
  const discount = (extra: object = {}) => ({
    code: 'ramadan20',
    kind: 'DISCOUNT_PERCENT',
    value: 20,
    ...extra,
  });

  it('takes the discount off and counts the use, giving it back on refusal', async () => {
    await as(admin)
      .post('/admin/promo-codes', discount({ maxUses: 1 }))
      .expect(201);
    const quote = await as(user)
      .post('/billing/quote', { planCode: 'PREMIUM', term: 'MONTH', promoCode: 'RAMADAN20' })
      .expect(200);
    expect(quote.body).toMatchObject({ listPrice: 7900, discount: 1580, amount: 6320 });

    const order = await as(user)
      .post('/billing/orders', placeBody({ promoCode: 'Ramadan20', expectedAmount: 6320 }))
      .expect(201);
    const other = await signIn('01055555555');
    const refused = await as(other)
      .post('/billing/quote', { planCode: 'PREMIUM', term: 'MONTH', promoCode: 'RAMADAN20' })
      .expect(409);
    expect(refused.body.error.details.reason).toBe('USED_UP');

    await as(admin)
      .post(`/admin/orders/${order.body.id}/reject`, { reason: 'التحويل موصلش' })
      .expect(200);
    await as(other)
      .post('/billing/quote', { planCode: 'PREMIUM', term: 'MONTH', promoCode: 'RAMADAN20' })
      .expect(200);
  });

  it('never lets the last use go to two people', async () => {
    await as(admin)
      .post('/admin/promo-codes', discount({ maxUses: 1 }))
      .expect(201);
    const other = await signIn('01055555555');
    const body = placeBody({ promoCode: 'RAMADAN20', expectedAmount: 6320 });
    const results = await Promise.all([
      as(user).post('/billing/orders', body),
      as(other).post('/billing/orders', body),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  });

  it('gives a sign-up gift once per person', async () => {
    for (const code of ['HELLO', 'HELLO2'])
      await as(admin)
        .post('/admin/promo-codes', { code, kind: 'SIGNUP_GIFT', planCode: 'PREMIUM', days: 14 })
        .expect(201);
    await as(user).post('/billing/redeem', { code: 'hello' }).expect(200);
    expect((await planOf(user)).source).toBe('GIFT');
    const again = await as(user).post('/billing/redeem', { code: 'HELLO2' }).expect(409);
    expect(again.body.error.details.reason).toBe('NOT_ELIGIBLE');
  });

  it('refuses a gift code to an old account and as a discount', async () => {
    await as(admin)
      .post('/admin/promo-codes', {
        code: 'HELLO',
        kind: 'SIGNUP_GIFT',
        planCode: 'PREMIUM',
        days: 14,
      })
      .expect(201);
    await as(user)
      .post('/billing/quote', { planCode: 'PREMIUM', term: 'MONTH', promoCode: 'HELLO' })
      .expect(409);
    await db.user.update({
      where: { id: user.user.id },
      data: { createdAt: new Date(Date.now() - 31 * DAY) },
    });
    await as(user).post('/billing/redeem', { code: 'HELLO' }).expect(409);
  });

  it('fixes the value once used and refuses broken codes', async () => {
    await as(admin)
      .post('/admin/promo-codes', discount({ value: 120 }))
      .expect(400);
    const created = await as(admin).post('/admin/promo-codes', discount()).expect(201);
    await as(admin).post('/admin/promo-codes', discount()).expect(409);
    const id = created.body.codes[0].id as string;
    await as(user)
      .post('/billing/orders', placeBody({ promoCode: 'RAMADAN20', expectedAmount: 6320 }))
      .expect(201);
    await as(admin).patch(`/admin/promo-codes/${id}`, { value: 50 }).expect(409);
    await as(admin).delete(`/admin/promo-codes/${id}`).expect(409);
    await as(admin).patch(`/admin/promo-codes/${id}`, { active: false }).expect(200);
  });
});

describe('offers', () => {
  const offer = (audience: string) => ({
    name: 'هدية',
    message: 'شهر بريميوم هدية',
    audience,
    planCode: 'PREMIUM',
    days: 30,
    startsAt: new Date(Date.now() - DAY).toISOString(),
    endsAt: new Date(Date.now() + DAY).toISOString(),
    active: true,
  });

  it('shows the offer, gives it once, then stops showing it', async () => {
    await as(admin).post('/admin/offers', offer('NEVER_RECORDED')).expect(201);
    const shown = await as(user).get('/billing/offer').expect(200);
    const id = shown.body.offer.id as string;
    const results = await Promise.all(
      [1, 2].map(() => as(user).post(`/billing/offer/${id}/claim`)),
    );
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    expect(daysLeft((await planOf(user)).currentPeriodEnd)).toBe(30);
    expect((await as(user).get('/billing/offer').expect(200)).body.offer).toBeNull();
  });

  it('keeps the founders offer for a contact the person proved', async () => {
    await as(admin).post('/admin/offers', offer('FOUNDERS')).expect(201);
    expect((await as(user).get('/billing/offer').expect(200)).body.offer).toBeNull();
    await db.waitlistEntry.create({
      data: { position: 3, name: 'منى', phone: '+201012345678', source: 'web' },
    });
    await db.user.update({ where: { id: user.user.id }, data: { phoneVerifiedAt: null } });
    expect((await as(user).get('/billing/offer').expect(200)).body.offer).toBeNull();
    await db.user.update({ where: { id: user.user.id }, data: { phoneVerifiedAt: new Date() } });
    expect((await as(user).get('/billing/offer').expect(200)).body.offer).not.toBeNull();
  });
});

describe('plans', () => {
  const plan = {
    name: 'رمضان',
    nameEn: 'Ramadan',
    monthlyPrice: 0,
    yearlyPrice: 0,
    customDays: 45,
    customPrice: 9900,
    active: true,
  };

  it('adds, sells, then archives a plan people bought', async () => {
    const limits = (await http.get('/v1/plans').expect(200)).body.plans.at(-1).limits as object;
    const created = await as(admin)
      .post('/admin/plans', { ...plan, limits })
      .expect(201);
    const code = created.body.plans.at(-1).code as string;
    await as(user).post('/billing/quote', { planCode: code, term: 'MONTH' }).expect(400);
    const order = await as(user)
      .post('/billing/orders', placeBody({ planCode: code, term: 'CUSTOM', expectedAmount: 9900 }))
      .expect(201);
    await as(admin).post(`/admin/orders/${order.body.id}/approve`).expect(200);
    const mine = await planOf(user);
    expect(mine).toMatchObject({ planCode: code, planName: 'رمضان' });
    expect(daysLeft(mine.currentPeriodEnd)).toBe(45);

    expect((await as(admin).delete(`/admin/plans/${code}`).expect(200)).body.result).toBe(
      'archived',
    );
    expect((await planOf(user)).planCode).toBe(code);
    const visible = (await http.get('/v1/plans').expect(200)).body.plans as { code: string }[];
    expect(visible.map((item) => item.code)).not.toContain(code);
  });

  it('protects the built-in plans and deletes an unused one', async () => {
    await as(admin).delete('/admin/plans/PREMIUM').expect(403);
    await as(admin).patch('/admin/plans/FREE', { monthlyPrice: 100 }).expect(403);
    await as(admin).patch('/admin/plans/FREE', { active: false }).expect(403);
    const limits = (await http.get('/v1/plans').expect(200)).body.plans.at(-1).limits as object;
    await as(admin)
      .post('/admin/plans', { ...plan, customPrice: null, limits })
      .expect(400);
    const created = await as(admin)
      .post('/admin/plans', { ...plan, limits })
      .expect(201);
    const code = created.body.plans.at(-1).code as string;
    expect((await as(admin).delete(`/admin/plans/${code}`).expect(200)).body.result).toBe(
      'deleted',
    );
  });
});
