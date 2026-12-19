import { z } from 'zod';
import { isoDate, pageMeta, pagination } from '../../lib/http/schemas.js';
import { planLimitsSchema } from '../subscriptions/plans.js';
import {
  billingInterval,
  planCode,
  subscriptionSchema,
} from '../subscriptions/subscriptions.schemas.js';
import { userSchema } from '../users/users.presenter.js';

export const overviewSchema = z
  .object({
    totals: z.object({
      users: z.number().int(),
      newLast7Days: z.number().int(),
      activeLast7Days: z.number().int(),
      suspended: z.number().int(),
      onboarded: z.number().int(),
      transactions: z.number().int(),
      transactionsLast7Days: z.number().int(),
      budgets: z.number().int(),
      recurring: z.number().int(),
      debts: z.number().int(),
      splits: z.number().int(),
    }),
    plans: z.object({
      FREE: z.number().int(),
      PREMIUM: z.number().int(),
      FAMILY: z.number().int(),
    }),
    trialing: z.number().int(),
    signupsByDay: z.array(z.object({ date: z.iso.date(), count: z.number().int() })),
  })
  .meta({ id: 'AdminOverview' });

export const userListQuery = pagination.extend({
  search: z.string().trim().max(80).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  plan: planCode.optional(),
});

export const adminUserRow = userSchema
  .extend({ status: z.enum(['ACTIVE', 'SUSPENDED']), planCode, lastSeenAt: isoDate.nullable() })
  .meta({ id: 'AdminUserRow' });

export const userListResponse = z
  .object({ items: z.array(adminUserRow), meta: pageMeta })
  .meta({ id: 'AdminUserList' });

export const auditEntrySchema = z
  .object({
    id: z.uuid(),
    action: z.string(),
    actor: z.union([z.object({ id: z.uuid(), name: z.string().nullable() }), z.null()]),
    targetUserId: z.uuid().nullable(),
    details: z.record(z.string(), z.unknown()).nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'AuditEntry' });

export const adminUserDetail = z
  .object({
    user: adminUserRow,
    subscription: subscriptionSchema,
    history: z.array(
      z.object({
        id: z.uuid(),
        planCode,
        status: z.string(),
        source: z.string(),
        currentPeriodEnd: isoDate,
        createdAt: isoDate,
      }),
    ),
    activeSessions: z.number().int(),
    finance: z.object({
      accounts: z.number().int(),
      transactions: z.number().int(),
      budgets: z.number().int(),
      recurring: z.number().int(),
      debts: z.number().int(),
      people: z.number().int(),
      lastTransactionAt: isoDate.nullable(),
    }),
    audit: z.array(auditEntrySchema),
  })
  .meta({ id: 'AdminUserDetail' });

export const updateUserBody = z
  .object({ status: z.enum(['ACTIVE', 'SUSPENDED']), role: z.enum(['USER', 'ADMIN']) })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');

export const grantBody = z
  .object({
    planCode,
    interval: billingInterval.nullable().default(null),
    days: z.number().int().min(1).max(3660).default(30),
  })
  .meta({ id: 'GrantSubscription' });

export const auditListResponse = z
  .object({ items: z.array(auditEntrySchema), meta: pageMeta })
  .meta({ id: 'AuditList' });

export const updatePlanBody = z
  .object({
    monthlyPrice: z.number().int().min(0),
    yearlyPrice: z.number().int().min(0),
    limits: planLimitsSchema,
  })
  .partial();
