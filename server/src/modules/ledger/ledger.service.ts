import type { Prisma, LedgerEntry } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { dateColumnValue, dateOnlyValue, jsonInteger } from '../reports/range.js';
import type { CreateLedgerInput, LedgerListInput, UpdateLedgerInput } from './ledger.schemas.js';

interface Deps {
  db: Database;
}

function present(entry: LedgerEntry) {
  return {
    id: entry.id,
    kind: entry.kind,
    amount: jsonInteger(entry.amount),
    day: dateColumnValue(entry.day),
    category: entry.category,
    partner: entry.partner,
    utmSource: entry.utmSource,
    utmCampaign: entry.utmCampaign,
    impressions: entry.impressions,
    clicks: entry.clicks,
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

function createData(input: CreateLedgerInput): Prisma.LedgerEntryUncheckedCreateInput {
  return {
    kind: input.kind,
    amount: BigInt(input.amount),
    day: dateOnlyValue(input.day),
    category: input.category ?? null,
    partner: input.partner ?? null,
    utmSource: input.utmSource ?? null,
    utmCampaign: input.utmCampaign ?? null,
    impressions: input.impressions ?? null,
    clicks: input.clicks ?? null,
    note: input.note ?? null,
  };
}

function updateData(input: UpdateLedgerInput): Prisma.LedgerEntryUpdateInput {
  return {
    ...(input.kind !== undefined ? { kind: input.kind } : {}),
    ...(input.amount !== undefined ? { amount: BigInt(input.amount) } : {}),
    ...(input.day !== undefined ? { day: dateOnlyValue(input.day) } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.partner !== undefined ? { partner: input.partner } : {}),
    ...(input.utmSource !== undefined ? { utmSource: input.utmSource } : {}),
    ...(input.utmCampaign !== undefined ? { utmCampaign: input.utmCampaign } : {}),
    ...(input.impressions !== undefined ? { impressions: input.impressions } : {}),
    ...(input.clicks !== undefined ? { clicks: input.clicks } : {}),
    ...(input.note !== undefined ? { note: input.note } : {}),
  };
}

async function lockEntry(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "LedgerEntry" WHERE "id" = ${id}::uuid FOR UPDATE
  `;
  if (!rows[0]) throw new AppError('NOT_FOUND', 'Ledger entry not found');
  const entry = await tx.ledgerEntry.findUnique({ where: { id } });
  if (!entry) throw new AppError('NOT_FOUND', 'Ledger entry not found');
  return entry;
}

export function createLedgerService({ db }: Deps) {
  async function list(input: LedgerListInput) {
    const where: Prisma.LedgerEntryWhereInput = {
      ...(input.kind ? { kind: input.kind } : {}),
      ...(input.from || input.to
        ? {
            day: {
              ...(input.from ? { gte: dateOnlyValue(input.from) } : {}),
              ...(input.to ? { lte: dateOnlyValue(input.to) } : {}),
            },
          }
        : {}),
    };
    const [total, entries] = await Promise.all([
      db.ledgerEntry.count({ where }),
      db.ledgerEntry.findMany({
        where,
        orderBy: [{ day: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
      }),
    ]);
    return {
      items: entries.map(present),
      meta: { page: input.page, pageSize: input.pageSize, total },
    };
  }

  async function create(actorId: string, input: CreateLedgerInput) {
    return db.$transaction(async (tx) => {
      const entry = await tx.ledgerEntry.create({
        data: { ...createData(input), createdById: actorId },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'ledger.create',
          details: { id: entry.id, newValues: present(entry) },
        },
      });
      return present(entry);
    });
  }

  async function update(actorId: string, id: string, input: UpdateLedgerInput) {
    return db.$transaction(async (tx) => {
      const current = await lockEntry(tx, id);
      const entry = await tx.ledgerEntry.update({ where: { id }, data: updateData(input) });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'ledger.update',
          details: { id, oldValues: present(current), newValues: present(entry) },
        },
      });
      return present(entry);
    });
  }

  async function remove(actorId: string, id: string) {
    await db.$transaction(async (tx) => {
      const current = await lockEntry(tx, id);
      await tx.ledgerEntry.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'ledger.delete',
          details: { id, oldValues: present(current) },
        },
      });
    });
  }

  return { list, create, update, remove };
}

export type LedgerService = ReturnType<typeof createLedgerService>;
