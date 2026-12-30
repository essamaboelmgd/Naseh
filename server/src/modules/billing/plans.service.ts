import { randomBytes } from 'node:crypto';
import type { Plan, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { FREE_PLAN, FULL_PLAN } from '../subscriptions/plans.js';
import { presentPlan } from '../subscriptions/subscriptions.service.js';
import type { CreatePlanInput, UpdatePlanInput } from './billing.schemas.js';

const BUILT_IN: readonly string[] = [FREE_PLAN, FULL_PLAN];

const usage = {
  _count: { select: { subscriptions: true, orders: true, promoCodes: true, offers: true } },
} as const;

type PlanUsage = Prisma.PlanGetPayload<{ include: typeof usage }>;

const isUnused = ({ _count }: PlanUsage) =>
  _count.subscriptions + _count.orders + _count.promoCodes + _count.offers === 0;

function assertCustomPair(plan: Pick<Plan, 'customDays' | 'customPrice'>) {
  if ((plan.customDays === null) !== (plan.customPrice === null))
    throw new AppError('VALIDATION_FAILED', 'A fixed length needs both days and a price', {
      field: plan.customDays === null ? 'customDays' : 'customPrice',
    });
}

/** The free plan is what everyone falls back to, so it stays visible and free. */
function assertFreeStaysFree(plan: Plan) {
  if (plan.code !== FREE_PLAN) return;
  if (!plan.active || plan.monthlyPrice || plan.yearlyPrice || plan.customPrice)
    throw new AppError('FORBIDDEN', 'The free plan cannot be hidden or priced');
}

export function createPlanAdminService(db: Database) {
  async function list() {
    const [plans, live] = await Promise.all([
      db.plan.findMany({ include: usage, orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }] }),
      db.subscription.groupBy({
        by: ['planCode'],
        where: { status: { in: ['TRIALING', 'ACTIVE'] }, currentPeriodEnd: { gt: new Date() } },
        _count: { _all: true },
      }),
    ]);
    const subscribers = new Map(live.map((row) => [row.planCode, row._count._all]));
    return {
      plans: plans.map((plan) => ({
        ...presentPlan(plan),
        active: plan.active,
        sortOrder: plan.sortOrder,
        builtIn: BUILT_IN.includes(plan.code),
        subscribers: subscribers.get(plan.code) ?? 0,
        deletable: !BUILT_IN.includes(plan.code) && isUnused(plan),
      })),
    };
  }

  async function create(actorId: string, input: CreatePlanInput) {
    await db.$transaction(async (tx) => {
      const { limits, ...fields } = input;
      const last = await tx.plan.aggregate({ _max: { sortOrder: true } });
      const plan = await tx.plan.create({
        data: {
          ...fields,
          code: `PLAN_${randomBytes(4).toString('hex').toUpperCase()}`,
          limits,
          sortOrder: (last._max.sortOrder ?? 0) + 1,
        },
      });
      assertCustomPair(plan);
      await tx.auditLog.create({
        data: { actorId, action: 'plan.create', details: { code: plan.code, name: plan.name } },
      });
    });
    return list();
  }

  async function update(actorId: string, code: string, input: UpdatePlanInput) {
    await db.$transaction(async (tx) => {
      const before = await tx.plan.findUnique({ where: { code } });
      if (!before) throw new AppError('NOT_FOUND', 'Plan not found');
      const after = await tx.plan.update({ where: { code }, data: input });
      assertCustomPair(after);
      assertFreeStaysFree(after);
      const changed = (Object.keys(input) as (keyof Plan)[]).filter(
        (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
      );
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'plan.update',
          details: {
            code,
            before: Object.fromEntries(changed.map((key) => [key, before[key]])),
            after: Object.fromEntries(changed.map((key) => [key, after[key]])),
          },
        },
      });
    });
    return list();
  }

  /** A plan someone bought keeps its record: it is hidden, and people on it finish their time. */
  async function remove(actorId: string, code: string) {
    if (BUILT_IN.includes(code)) throw new AppError('FORBIDDEN', 'Built-in plans stay');
    return db.$transaction(async (tx) => {
      const plan = await tx.plan.findUnique({ where: { code }, include: usage });
      if (!plan) throw new AppError('NOT_FOUND', 'Plan not found');
      const result = isUnused(plan) ? ('deleted' as const) : ('archived' as const);
      if (result === 'deleted') await tx.plan.delete({ where: { code } });
      else await tx.plan.update({ where: { code }, data: { active: false } });
      await tx.auditLog.create({
        data: { actorId, action: `plan.${result}`, details: { code, name: plan.name } },
      });
      return { result };
    });
  }

  return { list, create, update, remove };
}

export type PlanAdminService = ReturnType<typeof createPlanAdminService>;
