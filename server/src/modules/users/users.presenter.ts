import { z } from 'zod';
import type { User } from '../../generated/prisma/client.js';
import { isoDate } from '../../lib/http/schemas.js';
import { GOVERNORATES } from '../waitlist/governorates.js';

export const userSchema = z
  .object({
    id: z.uuid(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    name: z.string().nullable(),
    role: z.enum(['USER', 'ADMIN']),
    currency: z.string(),
    currencyRevision: z.number().int().nonnegative(),
    salaryDay: z.number().int().nullable(),
    governorate: z.enum(GOVERNORATES).nullable(),
    locale: z.string(),
    theme: z.enum(['system', 'light', 'dark']),
    onboarded: z.boolean(),
    twoFactor: z.boolean(),
    hasPassword: z.boolean(),
    createdAt: isoDate,
  })
  .meta({ id: 'User' });

export type UserDto = z.input<typeof userSchema>;

export const presentUser = (user: User): UserDto => ({
  id: user.id,
  phone: user.phone,
  email: user.email,
  name: user.name,
  role: user.role,
  currency: user.currency,
  currencyRevision: user.currencyRevision,
  salaryDay: user.salaryDay,
  governorate: GOVERNORATES.find((code) => code === user.governorate) ?? null,
  locale: user.locale,
  theme: user.theme,
  onboarded: user.onboardedAt !== null,
  twoFactor: user.totpEnabledAt !== null,
  hasPassword: user.passwordHash !== null,
  createdAt: user.createdAt.toISOString(),
});
