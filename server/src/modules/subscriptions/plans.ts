import { z } from 'zod';

const quota = z.number().int().nonnegative().nullable().describe('null means unlimited');

export const planLimitsSchema = z
  .object({
    accounts: quota,
    budgets: quota,
    goals: quota,
    holdings: quota,
    bankSenders: quota,
    aiQuestionsPerMonth: quota,
    familyMembers: z.number().int().positive(),
    statementImport: z.boolean(),
    receiptScan: z.boolean(),
    exports: z.boolean(),
    fullHistory: z.boolean(),
  })
  .meta({ id: 'PlanLimits' });

export type PlanLimits = z.infer<typeof planLimitsSchema>;
export type QuotaKey = {
  [K in keyof PlanLimits]: PlanLimits[K] extends number | null ? K : never;
}[keyof PlanLimits];
export type FeatureKey = {
  [K in keyof PlanLimits]: PlanLimits[K] extends boolean ? K : never;
}[keyof PlanLimits];

export const TRIAL_DAYS = 7;
