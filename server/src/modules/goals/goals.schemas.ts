import { z } from 'zod';
import { hasChanges, isoDate } from '../../lib/http/schemas.js';
import { amountSchema } from '../../lib/money.js';
import { CATEGORY_TONES } from '../categories/defaults.js';
import { accountRefSchema } from '../transactions/transactions.schemas.js';

export const GOAL_ICONS = [
  'shield',
  'car',
  'home',
  'gift',
  'laptop',
  'plane',
  'heart',
  'book',
  'phone',
  'ring',
  'baby',
  'tools',
  'game',
  'chart',
  'sparkles',
] as const;

export type GoalIcon = (typeof GOAL_ICONS)[number];
export type GoalTone = (typeof CATEGORY_TONES)[number];

export const goalKind = z.enum(['EMERGENCY', 'CUSTOM']);
export const goalStatus = z.enum(['ON_TRACK', 'BEHIND', 'DONE']);
const contributionType = z.enum(['DEPOSIT', 'WITHDRAWAL']);
const goalIcon = z.enum(GOAL_ICONS);
const goalTone = z.enum(CATEGORY_TONES);

export const goalSchema = z
  .object({
    id: z.uuid(),
    kind: goalKind.describe('EMERGENCY feeds the emergency-fund part of the health score'),
    name: z.string(),
    icon: goalIcon,
    tone: goalTone,
    note: z.string().nullable(),
    priority: z.boolean(),
    targetAmount: z.number().int().describe('Piastres'),
    savedAmount: z.number().int().describe('Deposits minus withdrawals'),
    remainingAmount: z.number().int(),
    percent: z.number().int().describe('0 to 100'),
    monthlyContribution: z.number().int().describe('What the user plans to set aside each month'),
    deadline: z.iso.date().nullable(),
    monthsLeft: z.number().int().nullable().describe('Months to the deadline; null without one'),
    monthlyNeeded: z
      .number()
      .int()
      .nullable()
      .describe('What to set aside each month to arrive by the deadline; null without one'),
    shortfall: z
      .number()
      .int()
      .nullable()
      .describe('monthlyNeeded minus the planned monthlyContribution, never negative'),
    etaDate: z.iso.date().nullable().describe('When the planned monthly contribution gets there'),
    etaMonths: z.number().int().nullable(),
    status: goalStatus.describe('BEHIND: no planned contribution or it arrives after the deadline'),
    completedAt: isoDate.nullable(),
    monthsToComplete: z
      .number()
      .int()
      .nullable()
      .describe('From creation to completion, at least 1'),
    lastContributionAt: isoDate.nullable(),
    archived: z.boolean(),
    createdAt: isoDate,
  })
  .meta({ id: 'Goal' });

export const contributionSchema = z
  .object({
    id: z.uuid(),
    goalId: z.uuid(),
    type: contributionType,
    amount: z.number().int(),
    account: z.union([accountRefSchema, z.null()]),
    note: z.string().nullable(),
    occurredAt: isoDate,
    createdAt: isoDate,
  })
  .meta({ id: 'GoalContribution' });

const recentContribution = contributionSchema
  .extend({ goalName: z.string(), goalIcon: goalIcon, goalTone: goalTone })
  .meta({ id: 'RecentGoalContribution' });

const seriesPoint = z.object({
  month: z.string().describe('YYYY-MM'),
  saved: z.number().int().describe('Total saved across active goals at the end of the month'),
  projected: z.boolean().describe('True for months ahead, assuming the planned contributions'),
});

export const goalListResponse = z
  .object({
    goals: z.array(goalSchema),
    summary: z.object({
      activeCount: z.number().int(),
      completedCount: z.number().int(),
      totalSaved: z.number().int(),
      totalTarget: z.number().int(),
      percent: z.number().int(),
      plannedMonthly: z.number().int().describe('Sum of the monthly contributions of active goals'),
      nearestId: z.uuid().nullable().describe('The unfinished goal closest to its target'),
      lastCompleted: z.union([goalSchema, z.null()]),
      series: z
        .array(seriesPoint)
        .describe('The last 6 months and the next 6 projected, oldest first'),
      recentContributions: z.array(recentContribution).describe('The latest 5 across all goals'),
    }),
  })
  .meta({ id: 'GoalList' });

export const goalDetailResponse = z
  .object({ goal: goalSchema, contributions: z.array(contributionSchema) })
  .meta({ id: 'GoalDetail' });

export const listGoalsQuery = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

const fields = {
  name: z.string().trim().min(2).max(40),
  icon: goalIcon,
  tone: goalTone,
  note: z.string().trim().max(200),
  targetAmount: amountSchema,
  monthlyContribution: z.number().int().min(0).max(1_000_000_000_000),
  deadline: z.iso.date(),
};

export const createGoalBody = z
  .object({
    kind: goalKind.default('CUSTOM'),
    name: fields.name,
    icon: fields.icon.default('sparkles'),
    tone: fields.tone.default('green'),
    note: fields.note.nullish(),
    priority: z.boolean().default(false),
    targetAmount: fields.targetAmount,
    monthlyContribution: fields.monthlyContribution.default(0),
    deadline: fields.deadline.nullish(),
  })
  .meta({ id: 'CreateGoal' });

export const updateGoalBody = z
  .object({
    name: fields.name.optional(),
    icon: fields.icon.optional(),
    tone: fields.tone.optional(),
    note: fields.note.nullable().optional(),
    priority: z.boolean().optional(),
    targetAmount: fields.targetAmount.optional(),
    monthlyContribution: fields.monthlyContribution.optional(),
    deadline: fields.deadline.nullable().optional(),
    archived: z.boolean().optional(),
  })
  .meta({ id: 'UpdateGoal' });

export const addContributionBody = z
  .object({
    type: contributionType,
    amount: amountSchema,
    accountId: z
      .uuid()
      .nullish()
      .describe('Where the money came from or went to; balances are not moved'),
    note: fields.note.nullish(),
    occurredAt: isoDate.optional().describe('Defaults to now'),
  })
  .meta({ id: 'AddGoalContribution' });

export const updateContributionBody = addContributionBody
  .omit({ type: true })
  .partial()
  .refine(hasChanges, 'Provide at least one field')
  .meta({ id: 'UpdateGoalContribution' });

export const contributionParams = z.object({ id: z.uuid(), contributionId: z.uuid() });
