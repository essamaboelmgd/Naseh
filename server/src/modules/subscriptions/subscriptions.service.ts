import type { Database } from '../../lib/prisma.js';
import type {
  BillingInterval,
  Plan,
  Prisma,
  Subscription,
  SubscriptionSource,
} from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { DAY, addMs } from '../../lib/time.js';
import {
  FREE_PLAN,
  FULL_PLAN,
  TRIAL_DAYS,
  planLimitsSchema,
  type FeatureKey,
  type PlanLimits,
  type QuotaKey,
} from './plans.js';

const LIVE_STATUSES = ['TRIALING', 'ACTIVE'] as const;

export interface GrantInput {
  planCode: string;
  periodEnd: Date;
  interval: BillingInterval | null;
}

export interface ActivateInput {
  planCode: string;
  days: number;
  interval: BillingInterval | null;
  source: SubscriptionSource;
}

export const presentPlan = (plan: Plan) => ({
  code: plan.code,
  name: plan.name,
  nameEn: plan.nameEn,
  description: plan.description,
  descriptionEn: plan.descriptionEn,
  monthlyPrice: plan.monthlyPrice,
  yearlyPrice: plan.yearlyPrice,
  customDays: plan.customDays,
  customPrice: plan.customPrice,
  highlighted: plan.highlighted,
  limits: planLimitsSchema.parse(plan.limits),
});

export function createSubscriptionService(db: Database) {
  async function listPlans() {
    const plans = await db.plan.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
    });
    return plans.map(presentPlan);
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
    const planCode = live?.planCode ?? (adminAccess ? FULL_PLAN : FREE_PLAN);
    const plan = await client.plan.findUniqueOrThrow({ where: { code: planCode } });
    const limits: PlanLimits = planLimitsSchema.parse(plan.limits);
    return {
      planCode,
      planName: plan.name,
      planNameEn: plan.nameEn,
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
      limits,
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
        planCode: FULL_PLAN,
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
      if (input.planCode !== FREE_PLAN) {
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

  /**
   * Gives days of a plan. Days bought while the same paid plan is running start when it ends;
   * a trial, another plan or none is replaced now. The caller holds the transaction, and the user
   * row lock keeps two activations from starting at the same moment.
   */
  async function activate(userId: string, input: ActivateInput, tx: Prisma.TransactionClient) {
    await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    const now = new Date();
    const live = await liveSubscription(userId, tx);
    const extend = live?.planCode === input.planCode && live.status === 'ACTIVE';
    const start = extend ? live.currentPeriodEnd : now;
    await tx.subscription.updateMany({
      where: { userId, status: { in: [...LIVE_STATUSES] } },
      data: { status: 'CANCELED', canceledAt: now },
    });
    return tx.subscription.create({
      data: {
        userId,
        planCode: input.planCode,
        status: 'ACTIVE',
        source: input.source,
        interval: input.interval,
        currentPeriodEnd: addMs(start, input.days * DAY),
      },
    });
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
    activate,
    assertWithinQuota,
    assertFeature,
  };
}

export type SubscriptionService = ReturnType<typeof createSubscriptionService>;
