import { z } from 'zod';
import { endpoint } from '../../lib/http/endpoint.js';
import { transactionType } from '../transactions/transactions.schemas.js';
import type { DailyReviewService } from './daily-review.service.js';

const response = z
  .object({
    date: z.iso.date(),
    streak: z.number().int().nonnegative(),
    reviewed: z.boolean(),
    days: z.array(z.object({ date: z.iso.date(), reviewed: z.boolean(), active: z.boolean() })),
    transactions: z.array(
      z.object({
        id: z.uuid(),
        title: z.string().nullable(),
        type: transactionType,
        amount: z.number().int(),
        currency: z.string(),
        accountName: z.string(),
        toAccountName: z.string().nullable(),
        categoryName: z.string().nullable(),
        categoryIcon: z.string().nullable(),
        categoryTone: z.string().nullable(),
      }),
    ),
  })
  .meta({ id: 'DailyReview' });

export function dailyReviewEndpoints(review: DailyReviewService) {
  return [
    endpoint({
      method: 'get',
      path: '/daily-review',
      tag: 'Daily review',
      summary: 'Get today’s review and streak',
      access: 'user',
      response,
      handler: ({ auth }) => review.get(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/daily-review/complete',
      tag: 'Daily review',
      summary: 'Complete today’s review',
      access: 'user',
      response,
      handler: ({ auth }) => review.complete(auth.userId),
    }),
  ];
}
