import { z } from 'zod';
import type { User } from '../../generated/prisma/client.js';
import { isoDate } from '../../lib/http/schemas.js';

export const userSchema = z
  .object({
    id: z.uuid(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    name: z.string().nullable(),
    role: z.enum(['USER', 'ADMIN']),
    currency: z.string(),
    salaryDay: z.number().int().nullable(),
    locale: z.string(),
    theme: z.enum(['system', 'light', 'dark']),
    onboarded: z.boolean(),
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
  salaryDay: user.salaryDay,
  locale: user.locale,
  theme: user.theme,
  onboarded: user.onboardedAt !== null,
  createdAt: user.createdAt.toISOString(),
});
