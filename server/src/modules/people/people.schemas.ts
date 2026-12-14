import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { currencySchema } from '../../lib/money.js';

const name = z.string().trim().min(2).max(60);
const alias = z.string().trim().min(1).max(60);
const phone = z.string().trim().max(30).nullable();
const note = z.string().trim().max(280).nullable();

const amounts = z.object({
  lent: z.number().int().describe('Still owed to the user'),
  borrowed: z.number().int().describe('Still owed by the user'),
  net: z.number().int().describe('lent minus borrowed; positive means they owe the user'),
});

export const balanceSchema = amounts
  .extend({
    currency: z.string(),
    otherCurrencies: z.array(amounts.extend({ currency: z.string() })),
  })
  .meta({ id: 'DebtBalance' });

export const personRefSchema = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'PersonRef' });

export const personSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    phone: z.string().nullable().describe('E.164, for example +201012345678'),
    note: z.string().nullable(),
    aliases: z.array(z.string()),
    archived: z.boolean(),
    debtCount: z.number().int(),
    balance: balanceSchema,
    createdAt: isoDate,
  })
  .meta({ id: 'Person' });

export const personListResponse = z
  .object({ people: z.array(personSchema) })
  .meta({ id: 'PersonList' });

export const listPeopleQuery = z.object({
  q: z.string().trim().min(1).max(60).optional().describe('Name or any alias'),
  includeArchived: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export const createPersonBody = z
  .object({
    name,
    phone: phone.optional(),
    note: note.optional(),
    aliases: z.array(alias).max(10).optional(),
  })
  .meta({ id: 'CreatePerson' });

export const updatePersonBody = createPersonBody
  .partial()
  .extend({ archived: z.boolean().optional() })
  .meta({ id: 'UpdatePerson' });

export const mergePersonBody = z.object({ intoId: z.uuid() }).meta({ id: 'MergePerson' });

export const statementQuery = z.object({ currency: currencySchema.optional() });

const statementEntry = z.object({
  date: isoDate,
  kind: z.enum(['DEBT', 'PAYMENT']),
  direction: z.enum(['LENT', 'BORROWED']).describe('Direction of the debt the entry belongs to'),
  title: z.string(),
  amount: z.number().int(),
  currency: z.string(),
  runningBalance: z.number().int().describe('Positive means the person owes the user'),
});

export const statementSchema = z
  .object({
    person: personRefSchema,
    currencies: z.array(
      z.object({
        currency: z.string(),
        entries: z.array(statementEntry),
        totals: z.object({
          lent: z.number().int().describe('Sum of debts the user lent'),
          borrowed: z.number().int().describe('Sum of debts the user borrowed'),
          receivedBack: z.number().int().describe('Payments received on lent debts'),
          paidBack: z.number().int().describe('Payments made on borrowed debts'),
          balance: z.number().int().describe('Positive means the person owes the user'),
        }),
      }),
    ),
  })
  .meta({ id: 'PersonStatement' });
