import type { OrderStatus, Prisma, SubscriptionOrder } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { addLocalDays, parseDateKey } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import { isUniqueViolation } from '../../lib/prisma-errors.js';
import { FREE_PLAN } from '../subscriptions/plans.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type {
  ApproveOrderInput,
  CustomChargeInput,
  ListOrdersQuery,
  PlaceOrderInput,
  QuoteInput,
  RefundOrderInput,
} from './billing.schemas.js';
import { lockUser } from './lock-user.js';
import { discountOf, priceOf } from './pricing.js';
import type { PromoService } from './promo.service.js';
import { takeBackUnusedDays } from './unused-days.js';

interface OrderDeps {
  db: Database;
  subscriptions: SubscriptionService;
  promos: PromoService;
}

const withDetails = {
  plan: { select: { name: true, nameEn: true } },
  promoCode: { select: { code: true } },
  user: { select: { id: true, name: true, phone: true, email: true } },
  reviewer: { select: { id: true, name: true } },
} as const;

type OrderRow = Prisma.SubscriptionOrderGetPayload<{ include: typeof withDetails }>;

const present = (order: OrderRow) => ({
  id: order.id,
  planCode: order.planCode,
  planName: order.plan.name,
  planNameEn: order.plan.nameEn,
  term: order.term,
  days: order.days,
  listPrice: order.listPrice,
  discount: order.discount,
  amount: order.amount,
  promoCode: order.promoCode?.code ?? null,
  status: order.status,
  method: order.method,
  reference: order.reference,
  note: order.note,
  reviewNote: order.reviewNote,
  createdAt: order.createdAt.toISOString(),
  reviewedAt: order.reviewedAt?.toISOString() ?? null,
});

const presentForAdmin = (order: OrderRow, referenceReused = false) => ({
  ...present(order),
  source: order.source,
  refundedAt: order.refundedAt?.toISOString() ?? null,
  user: order.user,
  reviewer: order.reviewer,
  referenceReused,
});

const intervalOf = (order: Pick<SubscriptionOrder, 'term'>) =>
  order.term === 'CUSTOM' ? null : order.term;

export function createOrderService({ db, subscriptions, promos }: OrderDeps) {
  async function price(
    tx: Prisma.TransactionClient,
    userId: string,
    input: QuoteInput,
    lock: boolean,
  ) {
    const plan = await tx.plan.findUnique({ where: { code: input.planCode } });
    const { price: listPrice, days } = priceOf(plan, input.term);
    const promo = input.promoCode
      ? await promos.discount(tx, {
          code: input.promoCode,
          userId,
          planCode: input.planCode,
          lock,
        })
      : null;
    const discount = promo ? discountOf(promo, listPrice) : 0;
    return { listPrice, days, discount, amount: listPrice - discount, promo };
  }

  async function quote(userId: string, input: QuoteInput) {
    const { promo, ...figures } = await price(db, userId, input, false);
    return { ...figures, promoCode: promo?.code ?? null };
  }

  async function place(userId: string, input: PlaceOrderInput) {
    try {
      const id = await db.$transaction(async (tx) => {
        await lockUser(tx, userId);
        if (await tx.subscriptionOrder.count({ where: { userId, status: 'PENDING' } }))
          throw new AppError('ORDER_PENDING', 'You already have a request being reviewed');
        const { promo, ...figures } = await price(tx, userId, input, true);
        if (figures.amount !== input.expectedAmount)
          throw new AppError('PRICE_CHANGED', 'The price changed. Check it and send again', {
            amount: figures.amount,
          });
        const method = await methodFor(tx, input, figures.amount);
        const order = await tx.subscriptionOrder.create({
          data: {
            ...figures,
            userId,
            planCode: input.planCode,
            term: input.term,
            source: 'USER',
            method,
            reference: input.reference ?? null,
            note: input.note ?? null,
            promoCodeId: promo?.id ?? null,
          },
        });
        if (promo)
          await tx.promoRedemption.create({
            data: { promoCodeId: promo.id, userId, orderId: order.id },
          });
        return order.id;
      });
      return present(await load(id));
    } catch (error) {
      if (isUniqueViolation(error))
        throw new AppError('ORDER_PENDING', 'You already have a request being reviewed');
      throw error;
    }
  }

  async function methodFor(tx: Prisma.TransactionClient, input: PlaceOrderInput, amount: number) {
    if (amount === 0) return null;
    const method = input.methodId
      ? await tx.billingMethod.findFirst({ where: { id: input.methodId, active: true } })
      : null;
    if (!method)
      throw new AppError('VALIDATION_FAILED', 'Choose how you paid', { field: 'methodId' });
    if (!input.reference)
      throw new AppError('VALIDATION_FAILED', 'Enter the number you paid from', {
        field: 'reference',
      });
    return `${method.name} · ${method.account}`.slice(0, 60);
  }

  const load = (id: string, client: Prisma.TransactionClient = db) =>
    client.subscriptionOrder.findUniqueOrThrow({ where: { id }, include: withDetails });

  /** Holds the order's row, so two people cannot decide on it at once. */
  async function lockOrder(tx: Prisma.TransactionClient, id: string, expected: OrderStatus) {
    const known = await tx.subscriptionOrder.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!known) throw new AppError('NOT_FOUND', 'Request not found');
    if (known.userId) await lockUser(tx, known.userId);
    await tx.$executeRaw`SELECT 1 FROM "SubscriptionOrder" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const order = await load(id, tx);
    if (order.status !== expected)
      throw new AppError('CONFLICT', 'This request was already handled', { status: order.status });
    return order;
  }

  /** An open request is removed with its account, so it always has an owner. */
  function ownerOf(order: Pick<OrderRow, 'userId'>) {
    if (!order.userId) throw new AppError('CONFLICT', 'This account was deleted');
    return order.userId;
  }

  const releaseCode = (tx: Prisma.TransactionClient, orderId: string) =>
    tx.promoRedemption.deleteMany({ where: { orderId } });

  const notify = (
    tx: Prisma.TransactionClient,
    order: Pick<OrderRow, 'id' | 'userId'>,
    message: { key: string; title: string; body: string },
  ) =>
    tx.notification.create({
      data: {
        userId: ownerOf(order),
        sourceKey: `order:${order.id}:${message.key}`,
        kind: 'GENERAL',
        title: message.title,
        body: message.body.slice(0, 500),
        link: '/subscription',
      },
    });

  async function mine(userId: string) {
    const orders = await db.subscriptionOrder.findMany({
      where: { userId },
      include: withDetails,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { orders: orders.map(present) };
  }

  async function cancel(userId: string, id: string) {
    await db.$transaction(async (tx) => {
      const own = await tx.subscriptionOrder.count({ where: { id, userId } });
      if (!own) throw new AppError('NOT_FOUND', 'Request not found');
      await lockOrder(tx, id, 'PENDING');
      await tx.subscriptionOrder.update({ where: { id }, data: { status: 'CANCELED' } });
      await releaseCode(tx, id);
    });
    return mine(userId);
  }

  async function approve(actorId: string, id: string, input: ApproveOrderInput) {
    await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id, 'PENDING');
      const days = input.days ?? order.days;
      const amount = input.amount ?? order.amount;
      const subscription = await subscriptions.activate(
        ownerOf(order),
        { planCode: order.planCode, days, interval: intervalOf(order), source: 'PAYMENT' },
        tx,
      );
      await tx.subscriptionOrder.update({
        where: { id },
        data: {
          status: 'APPROVED',
          days,
          amount,
          reviewerId: actorId,
          reviewedAt: new Date(),
          reviewNote: input.note ?? null,
          subscriptionId: subscription.id,
        },
      });
      await notify(tx, order, {
        key: 'approved',
        title: 'اشتراكك اتفعّل',
        body: `باقة ${order.plan.name} شغالة عندك دلوقتي.`,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: order.userId,
          action: 'order.approve',
          details: { orderId: id, days, amount, asked: { days: order.days, amount: order.amount } },
        },
      });
    });
    return presentForAdmin(await load(id));
  }

  async function reject(actorId: string, id: string, reason: string) {
    await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id, 'PENDING');
      await tx.subscriptionOrder.update({
        where: { id },
        data: {
          status: 'REJECTED',
          reviewerId: actorId,
          reviewedAt: new Date(),
          reviewNote: reason,
        },
      });
      await releaseCode(tx, id);
      await notify(tx, order, {
        key: 'rejected',
        title: 'طلب الاشتراك متقبلش',
        body: `السبب: ${reason}`,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: order.userId,
          action: 'order.reject',
          details: { orderId: id, reason },
        },
      });
    });
    return presentForAdmin(await load(id));
  }

  async function refund(actorId: string, id: string, input: RefundOrderInput) {
    await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id, 'APPROVED');
      if (order.amount === 0)
        throw new AppError('CONFLICT', 'Nothing was paid, so there is nothing to refund');
      await tx.subscriptionOrder.update({
        where: { id },
        data: { status: 'REFUNDED', refundedAt: new Date(), reviewNote: input.reason },
      });
      if (input.endSubscription) await takeBackUnusedDays(tx, order);
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: order.userId,
          action: 'order.refund',
          details: { orderId: id, amount: order.amount, ...input },
        },
      });
    });
    return presentForAdmin(await load(id));
  }

  /** An admin sells or gives a plan directly. `id` comes from the form, so a double tap is one. */
  async function charge(actorId: string, input: CustomChargeInput) {
    const existing = await db.subscriptionOrder.findUnique({ where: { id: input.id } });
    if (existing) {
      if (existing.userId !== input.userId || existing.source !== 'ADMIN')
        throw new AppError('CONFLICT', 'This request id is taken');
      return presentForAdmin(await load(input.id));
    }
    if (input.planCode === FREE_PLAN)
      throw new AppError('VALIDATION_FAILED', 'Choose a paid plan', { field: 'planCode' });
    try {
      await db.$transaction(async (tx) => {
        await lockUser(tx, input.userId);
        const plan = await tx.plan.findUnique({ where: { code: input.planCode } });
        if (!plan) throw new AppError('NOT_FOUND', 'Plan not found');
        const subscription = await subscriptions.activate(
          input.userId,
          {
            planCode: plan.code,
            days: input.days,
            interval: null,
            source: input.amount ? 'PAYMENT' : 'ADMIN',
          },
          tx,
        );
        const order = await tx.subscriptionOrder.create({
          data: {
            id: input.id,
            userId: input.userId,
            planCode: plan.code,
            term: 'CUSTOM',
            days: input.days,
            listPrice: input.amount,
            amount: input.amount,
            status: 'APPROVED',
            source: 'ADMIN',
            method: input.method ?? null,
            note: input.note ?? null,
            reviewerId: actorId,
            reviewedAt: new Date(),
            subscriptionId: subscription.id,
          },
        });
        await notify(tx, order, {
          key: 'approved',
          title: 'اشتراكك اتفعّل',
          body: `باقة ${plan.name} شغالة عندك دلوقتي.`,
        });
        await tx.auditLog.create({
          data: {
            actorId,
            targetUserId: input.userId,
            action: 'order.charge',
            details: {
              orderId: order.id,
              planCode: plan.code,
              days: input.days,
              amount: input.amount,
            },
          },
        });
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
    return presentForAdmin(await load(input.id));
  }

  /** One transfer sent in from two accounts is worth a second look before approving. */
  async function referencesOnOtherAccounts(rows: OrderRow[]) {
    const references = rows.flatMap((row) => (row.reference ? [row.reference] : []));
    if (!references.length) return new Set<string>();
    const same = await db.subscriptionOrder.findMany({
      where: { reference: { in: references } },
      select: { reference: true, userId: true },
    });
    return new Set(
      rows
        .filter((row) =>
          same.some((other) => other.reference === row.reference && other.userId !== row.userId),
        )
        .map((row) => row.id),
    );
  }

  async function list(query: ListOrdersQuery) {
    const search = query.search?.trim();
    const digits = search?.replace(/\D/g, '').replace(/^0+/, '');
    const base: Prisma.SubscriptionOrderWhereInput = {
      ...((query.from ?? query.to) && {
        createdAt: {
          ...(query.from && { gte: parseDateKey(query.from) }),
          ...(query.to && { lt: addLocalDays(parseDateKey(query.to), 1) }),
        },
      }),
      ...(search && {
        OR: [
          { user: { name: { contains: search, mode: 'insensitive' as const } } },
          { user: { email: { contains: search, mode: 'insensitive' as const } } },
          { reference: { contains: search, mode: 'insensitive' as const } },
          ...(digits ? [{ user: { phone: { contains: digits } } }] : []),
        ],
      }),
    };
    const where = { ...base, ...(query.status && { status: query.status }) };
    const [total, rows, statuses] = await Promise.all([
      db.subscriptionOrder.count({ where }),
      db.subscriptionOrder.findMany({
        where,
        include: withDetails,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.subscriptionOrder.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
    ]);
    const reused = await referencesOnOtherAccounts(rows);
    const count = (status: OrderStatus) =>
      statuses.find((row) => row.status === status)?._count._all ?? 0;
    return {
      items: rows.map((row) => presentForAdmin(row, reused.has(row.id))),
      counts: {
        PENDING: count('PENDING'),
        APPROVED: count('APPROVED'),
        REJECTED: count('REJECTED'),
        CANCELED: count('CANCELED'),
        REFUNDED: count('REFUNDED'),
      },
      meta: { page: query.page, pageSize: query.pageSize, total },
    };
  }

  return { quote, place, mine, cancel, approve, reject, refund, charge, list };
}

export type OrderService = ReturnType<typeof createOrderService>;
