import type { Database } from '../../lib/prisma.js';
import type {
  BillingInterval,
  PlanCode,
  Prisma,
  Subscription,
} from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { DAY, addMs } from '../../lib/time.js';
import {
  TRIAL_DAYS,
  planLimitsSchema,
  type FeatureKey,
  type PlanLimits,
  type QuotaKey,
} from './plans.js';

const LIVE_STATUSES = ['TRIALING', 'ACTIVE'] as const;

export interface GrantInput {
  planCode: PlanCode;
  periodEnd: Date;
  interval: BillingInterval | null;
}

export function createSubscriptionService(db: Database) {
  async function listPlans() {
    const plans = await db.plan.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
    });
    return plans.map((plan) => ({
      code: plan.code,
      monthlyPrice: plan.monthlyPrice,
      yearlyPrice: plan.yearlyPrice,
      limits: planLimitsSchema.parse(plan.limits),
    }));
  }

  async function limitsOf(
    code: PlanCode,
    client: Prisma.TransactionClient = db,
  ): Promise<PlanLimits> {
    const plan = await client.plan.findUniqueOrThrow({ where: { code } });
    return planLimitsSchema.parse(plan.limits);
  }

  async function expireEnded(userId: string, now: Date, client: Prisma.TransactionClient = db) {
    await client.subscription.updateMany({
      where: { userId, status: { in: [...LIVE_STATUSES] }, currentPeriodEnd: { lte: now } },
      data: { status: 'EXPIRED' },
    });
  }

  async function liveSubscription(
    userId: string,
    client: Prisma.TransactionClient = db,
  ): Promise<Subscription | null> {
    const now = new Date();
    await expireEnded(userId, now, client);
    return client.subscription.findFirst({
      where: { userId, status: { in: [...LIVE_STATUSES] }, currentPeriodEnd: { gt: now } },
      orderBy: { currentPeriodEnd: 'desc' },
    });
  }

  /**
   * The plan a user is on. Admins have no subscription of their own and always get Premium, so a
   * paid plan granted to an admin still wins and no admin ever hits a limit.
   */
  async function current(userId: string, client: Prisma.TransactionClient = db) {
    const [live, user] = await Promise.all([
      liveSubscription(userId, client),
      client.user.findUniqueOrThrow({
        where: { id: userId },
        select: { trialUsedAt: true, role: true },
      }),
    ]);
    const adminAccess = user.role === 'ADMIN' && !live;
    const planCode = live?.planCode ?? (adminAccess ? 'PREMIUM' : 'FREE');
    return {
      planCode,
      status:
        live?.status === 'TRIALING'
          ? ('TRIALING' as const)
          : live || adminAccess
            ? ('ACTIVE' as const)
            : ('FREE' as const),
      source: live?.source ?? (adminAccess ? ('ADMIN' as const) : null),
      interval: live?.interval ?? null,
      currentPeriodEnd: live?.currentPeriodEnd.toISOString() ?? null,
      cancelAtPeriodEnd: live?.cancelAtPeriodEnd ?? false,
      trialAvailable: !user.trialUsedAt && !live && !adminAccess,
      limits: await limitsOf(planCode, client),
    };
  }

  async function startTrial(userId: string) {
    const live = await liveSubscription(userId);
    const now = new Date();
    const claimed = await db.user.updateMany({
      where: { id: userId, trialUsedAt: null },
      data: { trialUsedAt: now },
    });
    if (claimed.count === 0 || live) {
      throw new AppError(
        'TRIAL_UNAVAILABLE',
        'The free trial is only available once, on the free plan',
      );
    }
    await db.subscription.create({
      data: {
        userId,
        planCode: 'PREMIUM',
        status: 'TRIALING',
        source: 'TRIAL',
        currentPeriodEnd: addMs(now, TRIAL_DAYS * DAY),
      },
    });
    return current(userId);
  }

  async function setCancelAtPeriodEnd(userId: string, cancel: boolean) {
    const live = await liveSubscription(userId);
    if (!live) throw new AppError('NOT_FOUND', 'There is no active subscription');
    await db.subscription.update({
      where: { id: live.id },
      data: { cancelAtPeriodEnd: cancel, canceledAt: cancel ? new Date() : null },
    });
    return current(userId);
  }

  async function grant(userId: string, input: GrantInput) {
    const now = new Date();
    await db.$transaction(async (tx) => {
      await tx.subscription.updateMany({
        where: { userId, status: { in: [...LIVE_STATUSES] } },
        data: { status: 'CANCELED', canceledAt: now },
      });
      if (input.planCode !== 'FREE') {
        await tx.subscription.create({
          data: {
            userId,
            planCode: input.planCode,
            status: 'ACTIVE',
            source: 'ADMIN',
            interval: input.interval,
            currentPeriodEnd: input.periodEnd,
          },
        });
      }
    });
    return current(userId);
  }

  async function assertWithinQuota(
    userId: string,
    key: QuotaKey,
    used: number,
    client: Prisma.TransactionClient = db,
  ) {
    const { limits } = await current(userId, client);
    const limit = limits[key];
    if (limit !== null && used >= limit) {
      throw new AppError('PLAN_LIMIT_REACHED', `Your plan allows ${limit} ${key}`, {
        limit: key,
        max: limit,
      });
    }
  }

  async function assertFeature(userId: string, feature: FeatureKey) {
    const { limits } = await current(userId);
    if (!limits[feature]) {
      throw new AppError('PLAN_LIMIT_REACHED', `Your plan does not include ${feature}`, {
        feature,
      });
    }
  }

  return {
    listPlans,
    current,
    startTrial,
    setCancelAtPeriodEnd,
    grant,
    assertWithinQuota,
    assertFeature,
  };
}

export type SubscriptionService = ReturnType<typeof createSubscriptionService>;
