import type { z } from 'zod';
import type { Database } from '../../lib/prisma.js';
import type { Prisma, PlanCode, User } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { DAY, addMs } from '../../lib/time.js';
import type { SessionStore } from '../auth/sessions.js';
import type { PriceUpdates } from '../prices/price-updates.js';
import type { PriceBook } from '../prices/prices.service.js';
import type { setPricesBody } from '../prices/prices.schemas.js';
import type {
  createInvestmentTypeBody,
  updateInvestmentTypeBody,
} from '../holdings/holdings.schemas.js';
import type { HoldingService } from '../holdings/holdings.service.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { presentUser } from '../users/users.presenter.js';

const SIGNUP_WINDOW_DAYS = 30;
const LIVE = { status: { in: ['TRIALING' as const, 'ACTIVE' as const] } };

interface UserFilters {
  page: number;
  pageSize: number;
  search?: string | undefined;
  status?: 'ACTIVE' | 'SUSPENDED' | undefined;
  plan?: PlanCode | undefined;
}

interface Deps {
  db: Database;
  subscriptions: SubscriptionService;
  sessions: SessionStore;
  prices: PriceBook;
  priceUpdates: PriceUpdates;
  holdings: HoldingService;
}

const toDateKey = (date: Date) => date.toISOString().slice(0, 10);

export function createAdminService({
  db,
  subscriptions,
  sessions,
  prices,
  priceUpdates,
  holdings,
}: Deps) {
  const liveWhere = (now: Date): Prisma.SubscriptionWhereInput => ({
    ...LIVE,
    currentPeriodEnd: { gt: now },
  });

  async function audit(
    actorId: string,
    action: string,
    targetUserId: string | null,
    details?: Prisma.InputJsonObject,
  ) {
    await db.auditLog.create({ data: { actorId, action, targetUserId, details: details ?? {} } });
  }

  async function overview() {
    const now = new Date();
    const weekAgo = addMs(now, -7 * DAY);
    const windowStart = addMs(now, -(SIGNUP_WINDOW_DAYS - 1) * DAY);
    windowStart.setUTCHours(0, 0, 0, 0);

    const [
      users,
      newLast7Days,
      activeLast7Days,
      suspended,
      onboarded,
      livePlans,
      trialing,
      signups,
      transactions,
      transactionsLast7Days,
      budgets,
      recurring,
      debts,
      splits,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { createdAt: { gte: weekAgo } } }),
      db.user.count({ where: { lastSeenAt: { gte: weekAgo } } }),
      db.user.count({ where: { status: 'SUSPENDED' } }),
      db.user.count({ where: { onboardedAt: { not: null } } }),
      db.subscription.groupBy({ by: ['planCode'], where: liveWhere(now), _count: { _all: true } }),
      db.subscription.count({ where: { ...liveWhere(now), status: 'TRIALING' } }),
      db.user.findMany({ where: { createdAt: { gte: windowStart } }, select: { createdAt: true } }),
      db.transaction.count(),
      db.transaction.count({ where: { createdAt: { gte: weekAgo } } }),
      db.budget.count(),
      db.recurringPayment.count(),
      db.debt.count(),
      db.splitBill.count(),
    ]);

    const paid = { PREMIUM: 0, FAMILY: 0 };
    for (const row of livePlans) {
      if (row.planCode !== 'FREE') paid[row.planCode] = row._count._all;
    }

    const perDay = new Map<string, number>();
    for (const { createdAt } of signups)
      perDay.set(toDateKey(createdAt), (perDay.get(toDateKey(createdAt)) ?? 0) + 1);
    const signupsByDay = Array.from({ length: SIGNUP_WINDOW_DAYS }, (_, index) => {
      const date = toDateKey(addMs(windowStart, index * DAY));
      return { date, count: perDay.get(date) ?? 0 };
    });

    return {
      totals: {
        users,
        newLast7Days,
        activeLast7Days,
        suspended,
        onboarded,
        transactions,
        transactionsLast7Days,
        budgets,
        recurring,
        debts,
        splits,
      },
      plans: { FREE: users - paid.PREMIUM - paid.FAMILY, ...paid },
      trialing,
      signupsByDay,
    };
  }

  async function livePlanByUser(userIds: string[]) {
    const live = await db.subscription.findMany({
      where: { userId: { in: userIds }, ...liveWhere(new Date()) },
      select: { userId: true, planCode: true },
    });
    return new Map(live.map((row) => [row.userId, row.planCode]));
  }

  const presentRow = (user: User, planCode: PlanCode) => ({
    ...presentUser(user),
    status: user.status,
    planCode,
    lastSeenAt: user.lastSeenAt?.toISOString() ?? null,
  });

  async function listUsers({ page, pageSize, search, status, plan }: UserFilters) {
    const now = new Date();
    const where: Prisma.UserWhereInput = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { phone: { contains: search } },
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(plan === 'FREE' ? { subscriptions: { none: liveWhere(now) } } : {}),
      ...(plan && plan !== 'FREE'
        ? { subscriptions: { some: { ...liveWhere(now), planCode: plan } } }
        : {}),
    };

    const [total, users] = await Promise.all([
      db.user.count({ where }),
      db.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const plans = await livePlanByUser(users.map((user) => user.id));

    return {
      items: users.map((user) => presentRow(user, plans.get(user.id) ?? 'FREE')),
      meta: { page, pageSize, total },
    };
  }

  const auditInclude = { actor: { select: { id: true, name: true } } } as const;
  type AuditRow = Prisma.AuditLogGetPayload<{ include: typeof auditInclude }>;
  const presentAudit = (entry: AuditRow) => ({
    id: entry.id,
    action: entry.action,
    actor: entry.actor,
    targetUserId: entry.targetUserId,
    details: (entry.details as Record<string, unknown> | null) ?? null,
    createdAt: entry.createdAt.toISOString(),
  });

  async function userDetail(userId: string) {
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('NOT_FOUND', 'User not found');

    const [
      subscription,
      history,
      activeSessions,
      entries,
      accounts,
      transactions,
      last,
      budgets,
      recurring,
      debts,
      people,
    ] = await Promise.all([
      subscriptions.current(userId),
      db.subscription.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 20 }),
      db.session.count({
        where: { userId, revokedAt: null, replacedAt: null, expiresAt: { gt: new Date() } },
      }),
      db.auditLog.findMany({
        where: { targetUserId: userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: auditInclude,
      }),
      db.account.count({ where: { userId } }),
      db.transaction.count({ where: { userId } }),
      db.transaction.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      db.budget.count({ where: { userId } }),
      db.recurringPayment.count({ where: { userId } }),
      db.debt.count({ where: { userId } }),
      db.person.count({ where: { userId } }),
    ]);

    return {
      user: presentRow(user, subscription.planCode),
      subscription,
      history: history.map((row) => ({
        id: row.id,
        planCode: row.planCode,
        status: row.status,
        source: row.source,
        currentPeriodEnd: row.currentPeriodEnd.toISOString(),
        createdAt: row.createdAt.toISOString(),
      })),
      activeSessions,
      finance: {
        accounts,
        transactions,
        budgets,
        recurring,
        debts,
        people,
        lastTransactionAt: last?.createdAt.toISOString() ?? null,
      },
      audit: entries.map(presentAudit),
    };
  }

  async function updateUser(
    actorId: string,
    userId: string,
    changes: { status?: 'ACTIVE' | 'SUSPENDED' | undefined; role?: 'USER' | 'ADMIN' | undefined },
  ) {
    if (actorId === userId)
      throw new AppError('FORBIDDEN', 'You cannot change your own role or status');
    const target = await db.user.findUnique({ where: { id: userId } });
    if (!target) throw new AppError('NOT_FOUND', 'User not found');
    if (target.demoExpiresAt && changes.role === 'ADMIN')
      throw new AppError('FORBIDDEN', 'Demo accounts cannot be promoted');

    await db.user.update({ where: { id: userId }, data: changes });
    if (changes.status === 'SUSPENDED') await sessions.revokeAllForUser(userId);
    await audit(actorId, 'user.update', userId, {
      before: { status: target.status, role: target.role },
      after: changes,
    });
    return userDetail(userId);
  }

  async function grantSubscription(
    actorId: string,
    userId: string,
    input: { planCode: PlanCode; interval: 'MONTH' | 'YEAR' | null; days: number },
  ) {
    const exists = await db.user.count({ where: { id: userId } });
    if (!exists) throw new AppError('NOT_FOUND', 'User not found');

    await subscriptions.grant(userId, {
      planCode: input.planCode,
      interval: input.interval,
      periodEnd: addMs(new Date(), input.days * DAY),
    });
    await audit(actorId, 'subscription.grant', userId, input);
    return userDetail(userId);
  }

  async function auditLog(page: number, pageSize: number) {
    const [total, entries] = await Promise.all([
      db.auditLog.count(),
      db.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: auditInclude,
      }),
    ]);
    return { items: entries.map(presentAudit), meta: { page, pageSize, total } };
  }

  async function updatePlan(
    actorId: string,
    code: PlanCode,
    changes: {
      monthlyPrice?: number | undefined;
      yearlyPrice?: number | undefined;
      limits?: Prisma.InputJsonObject | undefined;
    },
  ) {
    await db.plan.update({ where: { code }, data: changes });
    await audit(actorId, 'plan.update', null, { code, ...changes });
    return subscriptions.listPlans();
  }

  const listPrices = () => prices.list();

  async function setPrices(actorId: string, input: z.output<typeof setPricesBody>) {
    const now = new Date();
    const result = await priceUpdates.publishManual(
      input.prices.map((entry) => ({
        kind: entry.kind,
        symbol: entry.symbol,
        name: 'name' in entry ? (entry.name ?? null) : null,
        price: BigInt(entry.price),
        asOf: entry.asOf ? new Date(entry.asOf) : now,
      })),
    );
    await audit(actorId, 'prices.set', null, {
      count: input.prices.length,
      instruments: input.prices.map((entry) => `${entry.kind}:${entry.symbol}`),
      alertsTriggered: result.alertsTriggered,
    });
    return result;
  }

  const listInvestmentTypes = () => holdings.investmentTypes();

  async function createInvestmentType(
    actorId: string,
    input: z.output<typeof createInvestmentTypeBody>,
  ) {
    const created = await holdings.createInvestmentType(input);
    await audit(actorId, 'investmentType.create', null, { id: created.id, ...input });
    return created;
  }

  async function updateInvestmentType(
    actorId: string,
    id: string,
    input: z.output<typeof updateInvestmentTypeBody>,
  ) {
    const updated = await holdings.updateInvestmentType(id, input);
    await audit(actorId, 'investmentType.update', null, { id, ...input });
    return updated;
  }

  return {
    overview,
    listUsers,
    userDetail,
    updateUser,
    grantSubscription,
    auditLog,
    updatePlan,
    listPrices,
    setPrices,
    listInvestmentTypes,
    createInvestmentType,
    updateInvestmentType,
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
