import { z } from 'zod';
import { subscriptionSchema } from '../subscriptions/subscriptions.schemas.js';
import { GOVERNORATES } from '../waitlist/governorates.js';
import { userSchema } from './users.presenter.js';

const name = z.string().trim().min(2).max(60);
const currency = z.enum(['EGP', 'USD', 'SAR', 'AED', 'KWD', 'EUR']);
const salaryDay = z.number().int().min(1).max(31);

export const updateProfileBody = z
  .object({
    name,
    currency,
    salaryDay: salaryDay.nullable(),
    locale: z.enum(['ar', 'en']),
    theme: z.enum(['system', 'light', 'dark']),
    governorate: z.enum(GOVERNORATES).nullable(),
  })
  .partial()
  .meta({ id: 'UpdateProfile' });

export const onboardingBody = z
  .object({
    name,
    currency,
    salaryDay: salaryDay.nullable(),
    governorate: z.enum(GOVERNORATES).optional(),
  })
  .meta({ id: 'Onboarding' });

export const meResponse = z
  .object({ user: userSchema, subscription: subscriptionSchema })
  .meta({ id: 'Me' });

export const deleteProfileBody = z.object({ confirmation: z.literal('DELETE') });
