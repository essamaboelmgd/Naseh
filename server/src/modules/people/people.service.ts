import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import { normalizeMobile } from '../../lib/phone.js';
import type { Database } from '../../lib/prisma.js';
import { foldText } from '../../lib/text.js';
import type { z } from 'zod';
import { presentBalance } from '../debts/ledger.js';
import type { createPersonBody, statementQuery, updatePersonBody } from './people.schemas.js';

type CreateInput = z.output<typeof createPersonBody>;
type UpdateInput = z.output<typeof updatePersonBody>;
type StatementQuery = z.output<typeof statementQuery>;

const include = {
  aliases: { orderBy: { name: 'asc' } },
  debts: {
    select: {
      direction: true,
      amount: true,
      currency: true,
      payments: { select: { amount: true } },
    },
  },
} satisfies Prisma.PersonInclude;

type Row = Prisma.PersonGetPayload<{ include: typeof include }>;

function invalid(field: string, reason: string, message: string): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason });
}

function present(row: Row, mainCurrency: string) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    note: row.note,
    aliases: row.aliases.map((alias) => alias.name),
    archived: row.archivedAt !== null,
    debtCount: row.debts.length,
    balance: presentBalance(row.debts, mainCurrency),
    createdAt: row.createdAt.toISOString(),
  };
}

function normalizePhone(input: string | null | undefined): string | null | undefined {
  if (input === undefined) return undefined;
  if (input === null || input === '') return null;
  const phone = normalizeMobile(input);
  if (!phone) invalid('phone', 'INVALID', 'Enter a valid Egyptian mobile number');
  return phone;
}

/** Unique, trimmed aliases that differ from the name itself. */
function cleanAliases(name: string, aliases: readonly string[]): string[] {
  const seen = new Set([foldText(name)]);
  const kept: string[] = [];
  for (const alias of aliases) {
    const key = foldText(alias);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(alias.trim());
  }
  return kept;
}

const matches = (row: Row, q: string) =>
  [row.name, ...row.aliases.map((alias) => alias.name)].some((name) => foldText(name).includes(q));

export function createPeopleService(db: Database) {
  async function mainCurrency(userId: string) {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true },
    });
    return user.currency;
  }

  async function ownedRow(userId: string, id: string) {
    const row = await db.person.findFirst({ where: { id, userId }, include });
    if (!row) throw new AppError('NOT_FOUND', 'Person not found');
    return row;
  }

  async function owned(userId: string, id: string) {
    const person = await db.person.findFirst({ where: { id, userId } });
    if (!person) throw new AppError('NOT_FOUND', 'Person not found');
    return person;
  }

  async function list(userId: string, query: { q?: string | undefined; includeArchived: boolean }) {
    const rows = await db.person.findMany({
      where: { userId, ...(query.includeArchived ? {} : { archivedAt: null }) },
      include,
      orderBy: { name: 'asc' },
    });
    const q = query.q ? foldText(query.q) : null;
    const currency = await mainCurrency(userId);
    return {
      people: rows
        .filter((row) => q === null || matches(row, q))
        .map((row) => present(row, currency)),
    };
  }

  async function create(userId: string, input: CreateInput) {
    const row = await db.person.create({
      data: {
        userId,
        name: input.name,
        phone: normalizePhone(input.phone) ?? null,
        note: input.note || null,
        aliases: {
          create: cleanAliases(input.name, input.aliases ?? []).map((name) => ({ name })),
        },
      },
      include,
    });
    return present(row, await mainCurrency(userId));
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const current = await ownedRow(userId, id);
    const name = input.name ?? current.name;
    const phone = normalizePhone(input.phone);
    const aliases =
      input.aliases === undefined && input.name === undefined
        ? undefined
        : cleanAliases(name, input.aliases ?? current.aliases.map((alias) => alias.name));
    const row = await db.person.update({
      where: { id },
      data: {
        name,
        ...(phone === undefined ? {} : { phone }),
        ...(input.note === undefined ? {} : { note: input.note || null }),
        ...(input.archived === undefined
          ? {}
          : { archivedAt: input.archived ? (current.archivedAt ?? new Date()) : null }),
        ...(aliases === undefined
          ? {}
          : { aliases: { deleteMany: {}, create: aliases.map((alias) => ({ name: alias })) } }),
      },
      include,
    });
    return present(row, await mainCurrency(userId));
  }

  async function remove(userId: string, id: string) {
    await owned(userId, id);
    const debts = await db.debt.count({ where: { personId: id } });
    if (debts > 0) {
      throw new AppError('CONFLICT', 'This person still has debts', { reason: 'HAS_DEBTS' });
    }
    await db.person.delete({ where: { id } });
  }

  async function merge(userId: string, id: string, intoId: string) {
    if (id === intoId) invalid('intoId', 'SAME_PERSON', 'Pick a different person to merge into');
    const [source, target] = await Promise.all([ownedRow(userId, id), ownedRow(userId, intoId)]);
    const known = new Set([foldText(target.name), ...target.aliases.map((a) => foldText(a.name))]);
    const incoming = [source.name, ...source.aliases.map((alias) => alias.name)].filter((name) => {
      const key = foldText(name);
      if (known.has(key)) return false;
      known.add(key);
      return true;
    });

    await db.$transaction([
      db.debt.updateMany({ where: { personId: id }, data: { personId: intoId } }),
      db.splitParticipant.updateMany({ where: { personId: id }, data: { personId: intoId } }),
      db.personAlias.deleteMany({ where: { personId: id } }),
      db.personAlias.createMany({ data: incoming.map((name) => ({ personId: intoId, name })) }),
      db.person.delete({ where: { id } }),
    ]);
    return present(await ownedRow(userId, intoId), await mainCurrency(userId));
  }

  async function statement(userId: string, id: string, query: StatementQuery) {
    const person = await owned(userId, id);
    const debts = await db.debt.findMany({
      where: { personId: id, ...(query.currency ? { currency: query.currency } : {}) },
      include: { payments: true },
    });

    interface Entry {
      date: Date;
      createdAt: Date;
      order: number;
      kind: 'DEBT' | 'PAYMENT';
      direction: 'LENT' | 'BORROWED';
      title: string;
      amount: bigint;
      currency: string;
      effect: bigint;
    }
    const sign = (direction: 'LENT' | 'BORROWED') => (direction === 'LENT' ? 1n : -1n);
    const entries: Entry[] = debts.flatMap((debt) => [
      {
        date: debt.occurredAt,
        createdAt: debt.createdAt,
        order: 0,
        kind: 'DEBT' as const,
        direction: debt.direction,
        title: debt.title,
        amount: debt.amount,
        currency: debt.currency,
        effect: sign(debt.direction) * debt.amount,
      },
      ...debt.payments.map((payment) => ({
        date: payment.occurredAt,
        createdAt: payment.createdAt,
        order: 1,
        kind: 'PAYMENT' as const,
        direction: debt.direction,
        title: debt.title,
        amount: payment.amount,
        currency: debt.currency,
        effect: -sign(debt.direction) * payment.amount,
      })),
    ]);
    entries.sort(
      (a, b) =>
        a.date.getTime() - b.date.getTime() ||
        a.order - b.order ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );

    const currencies = [...new Set(entries.map((entry) => entry.currency))].sort();
    return {
      person: { id: person.id, name: person.name },
      currencies: currencies.map((currency) => {
        let running = 0n;
        const totals = { lent: 0n, borrowed: 0n, receivedBack: 0n, paidBack: 0n };
        const rows = entries
          .filter((entry) => entry.currency === currency)
          .map((entry) => {
            running += entry.effect;
            if (entry.kind === 'DEBT') {
              if (entry.direction === 'LENT') totals.lent += entry.amount;
              else totals.borrowed += entry.amount;
            } else if (entry.direction === 'LENT') totals.receivedBack += entry.amount;
            else totals.paidBack += entry.amount;
            return {
              date: entry.date.toISOString(),
              kind: entry.kind,
              direction: entry.direction,
              title: entry.title,
              amount: toNumber(entry.amount),
              currency,
              runningBalance: toNumber(running),
            };
          });
        return {
          currency,
          entries: rows,
          totals: {
            lent: toNumber(totals.lent),
            borrowed: toNumber(totals.borrowed),
            receivedBack: toNumber(totals.receivedBack),
            paidBack: toNumber(totals.paidBack),
            balance: toNumber(running),
          },
        };
      }),
    };
  }

  /** Finds a person by name or alias, ignoring spelling variants. */
  async function findByName(userId: string, name: string) {
    const key = foldText(name);
    const rows = await db.person.findMany({
      where: { userId, archivedAt: null },
      include: { aliases: true },
    });
    return rows.find((row) =>
      [row.name, ...row.aliases.map((a) => a.name)].some((n) => foldText(n) === key),
    );
  }

  return {
    list,
    create,
    update,
    remove,
    merge,
    statement,
    owned,
    findByName,
    get: async (userId: string, id: string) =>
      present(await ownedRow(userId, id), await mainCurrency(userId)),
  };
}

export type PeopleService = ReturnType<typeof createPeopleService>;
