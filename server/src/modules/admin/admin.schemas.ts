import { z } from 'zod';
import { isoDate, pageMeta, pagination } from '../../lib/http/schemas.js';
import { GOVERNORATES } from '../waitlist/governorates.js';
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
    plans: z.array(
      z.object({ code: planCode, name: z.string(), nameEn: z.string(), count: z.number().int() }),
    ),
    trialing: z.number().int(),
    signupsByDay: z.array(z.object({ date: z.iso.date(), count: z.number().int() })),
  })
  .meta({ id: 'AdminOverview' });

export const userListQuery = pagination
  .extend({
    search: z.string().trim().max(80).optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
    plan: planCode.optional(),
    governorate: z.enum(GOVERNORATES).optional(),
    source: z.string().trim().min(1).max(100).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .superRefine((value, context) => {
    if (value.from && value.to && value.from > value.to) {
      context.addIssue({
        code: 'custom',
        message: '`from` must be the same day as or earlier than `to`',
        path: ['from'],
      });
    }
  });

export const adminUserRow = userSchema
  .extend({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
    planCode,
    lastSeenAt: isoDate.nullable(),
    governorate: z.string().nullable(),
    utmSource: z.string().nullable(),
  })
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
    attribution: z.object({
      governorate: z.string().nullable(),
      utmSource: z.string().nullable(),
      utmMedium: z.string().nullable(),
      utmCampaign: z.string().nullable(),
      utmContent: z.string().nullable(),
      referrer: z.string().nullable(),
      signupClient: z.string().nullable(),
    }),
    emailVerified: z.boolean(),
    phoneVerified: z.boolean(),
    totalPaid: z.number().int().nonnegative(),
    orders: z.array(
      z.object({
        id: z.uuid(),
        planCode,
        term: z.enum(['MONTH', 'YEAR', 'CUSTOM']),
        days: z.number().int(),
        amount: z.number().int(),
        status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELED', 'REFUNDED']),
        source: z.enum(['USER', 'ADMIN']),
        method: z.string().nullable(),
        createdAt: isoDate,
        reviewedAt: isoDate.nullable(),
      }),
    ),
    redemptions: z.array(
      z.object({
        code: z.string(),
        kind: z.enum(['DISCOUNT_PERCENT', 'DISCOUNT_AMOUNT', 'SIGNUP_GIFT']),
        date: isoDate,
      }),
    ),
    offerClaims: z.array(z.object({ name: z.string(), date: isoDate })),
    sessions: z.array(
      z.object({
        id: z.uuid(),
        userAgent: z.string().nullable(),
        ip: z.string().nullable(),
        lastUsedAt: isoDate.nullable(),
        lastAuthenticatedAt: isoDate,
        expiresAt: isoDate,
        revoked: z.boolean(),
        createdAt: isoDate,
      }),
    ),
    waitlist: z
      .object({
        id: z.uuid(),
        position: z.number().int(),
        name: z.string(),
        phone: z.string(),
        email: z.string().nullable(),
        governorate: z.string().nullable(),
        source: z.string(),
        utmSource: z.string().nullable(),
        utmMedium: z.string().nullable(),
        utmCampaign: z.string().nullable(),
        utmContent: z.string().nullable(),
        createdAt: isoDate,
      })
      .nullable(),
    activity: z.object({
      accounts: z.number().int(),
      transactions: z.number().int(),
      budgets: z.number().int(),
      goals: z.number().int(),
      debts: z.number().int(),
      recurring: z.number().int(),
      holdings: z.number().int(),
      lastRecordedAt: isoDate.nullable(),
    }),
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

const financeAccount = z.object({
  id: z.uuid(),
  name: z.string(),
  kind: z.string(),
  institution: z.string().nullable(),
  last4: z.string().nullable(),
  currency: z.string(),
  balance: z.number().int(),
  openingBalance: z.number().int(),
  creditLimit: z.number().int().nullable(),
  statementDay: z.number().int().nullable(),
  dueDay: z.number().int().nullable(),
  minPaymentPercent: z.number().int().nullable(),
  excludeFromTotal: z.boolean(),
  linkedAccountId: z.uuid().nullable(),
  archived: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: isoDate,
});

export const userFinanceResponse = z
  .object({
    accounts: z.array(financeAccount),
    budgets: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        amount: z.number().int(),
        period: z.enum(['WEEKLY', 'MONTHLY']),
        alertPercent: z.number().int(),
        archived: z.boolean(),
        categories: z.array(z.object({ id: z.uuid(), name: z.string() })),
      }),
    ),
    goals: z.array(
      z.object({
        id: z.uuid(),
        kind: z.string(),
        name: z.string(),
        targetAmount: z.number().int(),
        monthlyContribution: z.number().int(),
        deadline: isoDate.nullable(),
        priority: z.boolean(),
        completedAt: isoDate.nullable(),
        archived: z.boolean(),
      }),
    ),
    debts: z.array(
      z.object({
        id: z.uuid(),
        direction: z.enum(['LENT', 'BORROWED']),
        title: z.string(),
        amount: z.number().int(),
        paid: z.number().int(),
        remaining: z.number().int(),
        currency: z.string(),
        occurredAt: isoDate,
        dueAt: isoDate.nullable(),
        accountId: z.uuid().nullable(),
        person: z.object({ id: z.uuid(), name: z.string() }),
      }),
    ),
    recurring: z.array(
      z.object({
        id: z.uuid(),
        kind: z.enum(['BILL', 'SUBSCRIPTION', 'INSTALLMENT']),
        name: z.string(),
        amount: z.number().int(),
        currency: z.string(),
        accountId: z.uuid().nullable(),
        categoryId: z.uuid().nullable(),
        frequency: z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']),
        nextDueDate: isoDate,
        totalInstallments: z.number().int().nullable(),
        archived: z.boolean(),
      }),
    ),
    holdings: z.array(
      z.object({
        id: z.uuid(),
        kind: z.string(),
        name: z.string().nullable(),
        symbol: z.string().nullable(),
        quantity: z.string().nullable(),
        costBasis: z.number().int().nullable(),
        manualValue: z.number().int().nullable(),
        principal: z.number().int().nullable(),
        annualRateBp: z.number().int().nullable(),
        startDate: isoDate.nullable(),
        endDate: isoDate.nullable(),
        payoutFrequency: z.string().nullable(),
        platform: z.string().nullable(),
        yieldHandling: z.enum(['MANUAL', 'PAYOUT', 'COMPOUND']),
        payoutAccountId: z.uuid().nullable(),
        closedAt: isoDate.nullable(),
        createdAt: isoDate,
      }),
    ),
    transactions: z.array(
      z.object({
        id: z.uuid(),
        type: z.enum([
          'EXPENSE',
          'INCOME',
          'TRANSFER',
          'REFUND',
          'ADJUSTMENT',
          'DEBT_OUT',
          'DEBT_IN',
        ]),
        amount: z.number().int(),
        fee: z.number().int(),
        toAmount: z.number().int().nullable(),
        account: z
          .object({ id: z.uuid(), name: z.string(), kind: z.string(), currency: z.string() })
          .nullable(),
        toAccount: z
          .object({ id: z.uuid(), name: z.string(), kind: z.string(), currency: z.string() })
          .nullable(),
        category: z.object({ id: z.uuid(), name: z.string() }).nullable(),
        title: z.string().nullable(),
        note: z.string().nullable(),
        occurredAt: isoDate,
        createdAt: isoDate,
      }),
    ),
  })
  .meta({ id: 'AdminUserFinance' });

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
