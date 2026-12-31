import { accountRefSelect, presentAccountRef } from '../accounts/account-ref.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { MAX_AMOUNT, toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import { randomToken } from '../../lib/crypto.js';
import { DAY } from '../../lib/time.js';
import type { z } from 'zod';
import type { CategoryService } from '../categories/categories.service.js';
import { presentCategoryRef } from '../categories/categories.service.js';
import { OTHER_CATEGORY } from '../categories/defaults.js';
import type { DebtService } from '../debts/debts.service.js';
import { remainingOf } from '../debts/ledger.js';
import type { PeopleService } from '../people/people.service.js';
import {
  baseShares,
  charges,
  itemsSubtotal,
  proportionalShares,
  splitEvenly,
  toBasisPoints,
  type PricedItem,
} from './shares.js';
import type {
  createSplitBody,
  listSplitsQuery,
  settleParticipantBody,
  updateSplitBody,
} from './splits.schemas.js';

type Client = Prisma.TransactionClient;
type CreateInput = z.output<typeof createSplitBody>;
type ListQuery = z.output<typeof listSplitsQuery>;
type PlanInput = Pick<
  CreateInput,
  'method' | 'subtotal' | 'taxPercent' | 'servicePercent' | 'participants' | 'items'
>;

const TOKEN_BYTES = 16;
const TRANSACTION_TIMEOUT_MS = 20_000;
const ANONYMOUS_OWNER = 'صاحب الفاتورة';

const include = {
  account: accountRefSelect,
  category: true,
  participants: {
    orderBy: { sortOrder: 'asc' },
    include: {
      debt: { select: { amount: true, payments: { select: { amount: true, occurredAt: true } } } },
    },
  },
  items: { orderBy: { sortOrder: 'asc' }, include: { assignees: true } },
} satisfies Prisma.SplitBillInclude;

type Row = Prisma.SplitBillGetPayload<{ include: typeof include }>;

function invalid(field: string, reason: string, message: string): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason });
}

/**
 * When a participant finished paying. Their debt decides while it exists, so correcting or
 * deleting a payment reopens the share; `settledAt` only speaks for shares without a debt.
 */
function settledAtOf({ debt, isMe, settledAt }: Row['participants'][number]): Date | null {
  if (isMe || !debt) return settledAt;
  if (remainingOf(debt) > 0n) return null;
  const lastPaid = Math.max(...debt.payments.map((payment) => payment.occurredAt.getTime()));
  return Number.isFinite(lastPaid) ? new Date(lastPaid) : settledAt;
}

const percentOf = (basisPoints: number) => basisPoints / 100;

function presentFields(row: Row, currency: string) {
  return {
    id: row.id,
    title: row.title,
    occurredAt: row.occurredAt.toISOString(),
    subtotal: toNumber(row.subtotal),
    taxPercent: percentOf(row.taxBasisPoints),
    servicePercent: percentOf(row.serviceBasisPoints),
    total: toNumber(row.total),
    currency,
    method: row.method,
    paidByMe: row.paidByMe,
    createdAt: row.createdAt.toISOString(),
  };
}

function presentSummary(row: Row, currency: string) {
  return {
    ...presentFields(row, currency),
    participantCount: row.participants.length,
    claimedCount: row.participants.filter((p) => p.claimedPaidAt).length,
    settledCount: row.participants.filter((p) => settledAtOf(p)).length,
  };
}

function presentDetail(row: Row, currency: string) {
  const { tax, service } = charges(row.subtotal, row.taxBasisPoints, row.serviceBasisPoints);
  return {
    ...presentFields(row, currency),
    taxAmount: toNumber(tax),
    serviceAmount: toNumber(service),
    account: row.account ? presentAccountRef(row.account) : null,
    category: row.category ? presentCategoryRef(row.category) : null,
    transactionId: row.transactionId,
    publicToken: row.publicToken,
    publicUrlPath: `/s/${row.publicToken}`,
    participants: row.participants.map((p) => ({
      id: p.id,
      name: p.name,
      personId: p.personId,
      isMe: p.isMe,
      share: toNumber(p.share),
      claimedPaidAt: p.claimedPaidAt?.toISOString() ?? null,
      settledAt: settledAtOf(p)?.toISOString() ?? null,
      debtId: p.debtId,
    })),
    items: row.items.map((item) => ({
      id: item.id,
      name: item.name,
      price: toNumber(item.price),
      quantity: item.quantity,
      assignees: item.assignees.map((a) => a.participantId),
    })),
  };
}

interface Plan {
  subtotal: bigint;
  taxBasisPoints: number;
  serviceBasisPoints: number;
  total: bigint;
  shares: bigint[];
  items: (PricedItem & { name: string })[] | null;
}

/** An equal split divides the total itself; by items, each person's items scale with the charges. */
function sharesOf(count: number, subtotal: bigint, total: bigint, items: Plan['items']) {
  if (items === null) return splitEvenly(total, count);
  return proportionalShares(baseShares(count, subtotal, items), subtotal, total);
}

/** All the money math for a new split; throws on input that cannot add up. */
function plan(input: PlanInput): Plan {
  const keys = input.participants.map((p) => p.key);
  if (new Set(keys).size !== keys.length) {
    invalid('participants', 'DUPLICATE_KEY', 'Each participant needs its own key');
  }
  const mine = input.participants.filter((p) => p.isMe).length;
  if (mine !== 1) invalid('participants', 'ONE_ME_REQUIRED', 'Mark exactly one participant as you');

  const taxBasisPoints = toBasisPoints(input.taxPercent);
  if (taxBasisPoints === null) invalid('taxPercent', 'PRECISION', 'At most two decimals');
  const serviceBasisPoints = toBasisPoints(input.servicePercent);
  if (serviceBasisPoints === null) invalid('servicePercent', 'PRECISION', 'At most two decimals');

  let items: Plan['items'] = null;
  let subtotal: bigint;
  if (input.method === 'ITEMS') {
    if (!input.items) invalid('items', 'REQUIRED', 'Add the items on the bill');
    items = input.items.map((item) => {
      const assignees = [...new Set(item.assignees)].map((key) => keys.indexOf(key));
      if (assignees.includes(-1)) invalid('items', 'UNKNOWN_PARTICIPANT', 'Unknown participant');
      return {
        name: item.name,
        price: BigInt(item.price),
        quantity: item.quantity,
        assignees: assignees.sort((a, b) => a - b),
      };
    });
    subtotal = itemsSubtotal(items);
    if (input.subtotal !== undefined && BigInt(input.subtotal) !== subtotal) {
      invalid('subtotal', 'MISMATCH', 'The items add up to a different amount');
    }
  } else {
    if (input.items) invalid('items', 'NOT_ALLOWED', 'Only for splits by items');
    if (input.subtotal === undefined) invalid('subtotal', 'REQUIRED', 'Enter the bill amount');
    subtotal = BigInt(input.subtotal);
  }

  const { total } = charges(subtotal, taxBasisPoints, serviceBasisPoints);
  if (subtotal > BigInt(MAX_AMOUNT) || total > BigInt(MAX_AMOUNT)) {
    invalid('subtotal', 'TOO_LARGE', 'This bill is larger than the app accepts');
  }
  return {
    subtotal,
    taxBasisPoints,
    serviceBasisPoints,
    total,
    shares: sharesOf(input.participants.length, subtotal, total, items),
    items,
  };
}

function preview(input: PlanInput) {
  const split = plan(input);
  const { tax, service } = charges(split.subtotal, split.taxBasisPoints, split.serviceBasisPoints);
  return {
    subtotal: toNumber(split.subtotal),
    taxAmount: toNumber(tax),
    serviceAmount: toNumber(service),
    total: toNumber(split.total),
    shares: input.participants.map((participant, index) => ({
      key: participant.key,
      share: toNumber(split.shares[index] ?? 0n),
    })),
  };
}

interface Dependencies {
  db: Database;
  debts: DebtService;
  people: PeopleService;
  categories: CategoryService;
}

export function createSplitService({ db, debts, people, categories }: Dependencies) {
  async function currencyOf(userId: string) {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true },
    });
    return user.currency;
  }

  async function ownedRow(userId: string, id: string) {
    const row = await db.splitBill.findFirst({ where: { id, userId }, include });
    if (!row) throw new AppError('NOT_FOUND', 'Split not found');
    return row;
  }

  async function checkReferences(userId: string, input: CreateInput) {
    if (input.accountId) {
      if (!input.paidByMe) invalid('accountId', 'NOT_ALLOWED', 'Only when you paid the bill');
      const account = await db.account.findFirst({ where: { id: input.accountId, userId } });
      if (!account) throw new AppError('NOT_FOUND', 'Account not found');
      if (account.archivedAt) invalid('accountId', 'ARCHIVED', 'This account is archived');
      if (account.currency !== (await currencyOf(userId))) {
        invalid('accountId', 'CURRENCY_MISMATCH', 'Bills are split in your main currency');
      }
    }
    if (input.categoryId) {
      const category = await categories.owned(userId, input.categoryId);
      if (category.kind !== 'EXPENSE')
        invalid('categoryId', 'KIND_MISMATCH', 'Not an expense category');
      if (category.archivedAt) invalid('categoryId', 'ARCHIVED', 'This category is archived');
    }
    if (input.paidByPersonId) {
      if (input.paidByMe) invalid('paidByPersonId', 'NOT_ALLOWED', 'Only when someone else paid');
      await people.owned(userId, input.paidByPersonId);
    }
    const personIds = input.participants.flatMap((p) => (p.personId ? [p.personId] : []));
    const found = await db.person.count({ where: { userId, id: { in: personIds } } });
    if (found !== new Set(personIds).size) throw new AppError('NOT_FOUND', 'Person not found');
  }

  /** The person a participant owes. Without a saved one, they are created from their label; `reuseByName` picks an existing person with that name instead. */
  async function personFor(
    client: Client,
    userId: string,
    participant: { name: string; personId?: string | null | undefined },
    reuseByName: boolean,
  ): Promise<string> {
    if (participant.personId) return participant.personId;
    if (reuseByName) {
      const existing = await people.findByName(userId, participant.name);
      if (existing) return existing.id;
    }
    const created = await client.person.create({ data: { userId, name: participant.name } });
    return created.id;
  }

  async function ownExpense(client: Client, userId: string, input: CreateInput, amount: bigint) {
    const fallback = input.categoryId
      ? null
      : await client.category.findFirst({ where: { userId, key: OTHER_CATEGORY.EXPENSE } });
    const transaction = await client.transaction.create({
      data: {
        userId,
        type: 'EXPENSE',
        accountId: input.accountId as string,
        amount,
        categoryId: input.categoryId ?? fallback?.id ?? null,
        title: input.title,
        note: input.categoryId ? null : input.title,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
      },
    });
    return transaction.id;
  }

  async function create(userId: string, input: CreateInput) {
    const split = plan(input);
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
    if (occurredAt.getTime() > Date.now() + DAY) {
      invalid('occurredAt', 'FUTURE_DATE', 'This date cannot be in the future');
    }
    await checkReferences(userId, input);

    const id = await db.$transaction(
      async (tx) => {
        const bill = await tx.splitBill.create({
          data: {
            userId,
            title: input.title,
            occurredAt,
            subtotal: split.subtotal,
            taxBasisPoints: split.taxBasisPoints,
            serviceBasisPoints: split.serviceBasisPoints,
            total: split.total,
            method: input.method,
            paidByMe: input.paidByMe,
            accountId: input.accountId ?? null,
            categoryId: input.categoryId ?? null,
            publicToken: randomToken(TOKEN_BYTES),
          },
        });

        const created: { id: string }[] = [];
        for (const [index, participant] of input.participants.entries()) {
          created.push(
            await tx.splitParticipant.create({
              data: {
                splitId: bill.id,
                name: participant.name,
                personId: participant.personId ?? null,
                isMe: participant.isMe === true,
                share: split.shares[index] ?? 0n,
                sortOrder: index,
              },
            }),
          );
        }
        for (const [index, item] of (split.items ?? []).entries()) {
          await tx.splitItem.create({
            data: {
              splitId: bill.id,
              name: item.name,
              price: item.price,
              quantity: item.quantity,
              sortOrder: index,
              assignees: {
                create: item.assignees.map((position) => ({
                  participantId: created[position]?.id ?? '',
                })),
              },
            },
          });
        }

        let transactionId: string | null = null;
        let ownShare = 0n;
        for (const [index, participant] of input.participants.entries()) {
          const row = created[index];
          const share = split.shares[index] ?? 0n;
          if (!row || share === 0n) continue;

          if (participant.isMe) {
            ownShare = share;
            if (!input.paidByMe && input.paidByPersonId) {
              const debt = await debts.recordIn(tx, userId, {
                personId: input.paidByPersonId,
                direction: 'BORROWED',
                amount: toNumber(share),
                title: input.title,
                occurredAt: occurredAt.toISOString(),
              });
              await tx.splitParticipant.update({
                where: { id: row.id },
                data: { debtId: debt.id },
              });
            }
            continue;
          }
          if (!input.paidByMe) continue;
          const personId = await personFor(tx, userId, participant, input.createPeople);
          const debt = await debts.recordIn(tx, userId, {
            personId,
            direction: 'LENT',
            amount: toNumber(share),
            title: input.title,
            occurredAt: occurredAt.toISOString(),
            accountId: input.accountId ?? null,
          });
          await tx.splitParticipant.update({
            where: { id: row.id },
            data: { debtId: debt.id, personId },
          });
        }
        if (input.paidByMe && input.accountId && ownShare > 0n) {
          transactionId = await ownExpense(tx, userId, input, ownShare);
        }
        if (transactionId) {
          await tx.splitBill.update({ where: { id: bill.id }, data: { transactionId } });
        }
        return bill.id;
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );
    return presentDetail(await ownedRow(userId, id), await currencyOf(userId));
  }

  async function list(userId: string, query: ListQuery) {
    const currency = await currencyOf(userId);
    const [total, rows] = await Promise.all([
      db.splitBill.count({ where: { userId } }),
      db.splitBill.findMany({
        where: { userId },
        include,
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return {
      items: rows.map((row) => presentSummary(row, currency)),
      meta: { page: query.page, pageSize: query.pageSize, total },
    };
  }

  async function rename(userId: string, id: string, input: z.output<typeof updateSplitBody>) {
    await ownedRow(userId, id);
    await db.splitBill.update({ where: { id }, data: { title: input.title } });
    return presentDetail(await ownedRow(userId, id), await currencyOf(userId));
  }

  async function regenerateToken(userId: string, id: string) {
    await ownedRow(userId, id);
    await db.splitBill.update({ where: { id }, data: { publicToken: randomToken(TOKEN_BYTES) } });
    return presentDetail(await ownedRow(userId, id), await currencyOf(userId));
  }

  async function remove(userId: string, id: string) {
    const row = await ownedRow(userId, id);
    const debtIds = row.participants.flatMap((p) => (p.debtId ? [p.debtId] : []));
    await db.$transaction(async (tx) => {
      await debts.removeIn(tx, userId, debtIds);
      if (row.transactionId) {
        await tx.transaction.deleteMany({ where: { id: row.transactionId, userId } });
      }
      await tx.splitBill.delete({ where: { id } });
    });
  }

  async function settleParticipant(
    userId: string,
    id: string,
    participantId: string,
    input: z.output<typeof settleParticipantBody>,
  ) {
    const row = await ownedRow(userId, id);
    const participant = row.participants.find((p) => p.id === participantId);
    if (!participant) throw new AppError('NOT_FOUND', 'Participant not found');
    if (participant.isMe) invalid('participantId', 'IS_OWNER', 'You do not pay yourself');

    if (participant.debtId) {
      const debt = await debts.get(userId, participant.debtId);
      if (debt.remaining > 0) {
        await db.$transaction((tx) =>
          debts.payIn(tx, userId, debt.id, { accountId: input.accountId }),
        );
      }
    }
    if (!participant.settledAt) {
      await db.splitParticipant.update({
        where: { id: participantId },
        data: { settledAt: new Date() },
      });
    }
    return presentDetail(await ownedRow(userId, id), await currencyOf(userId));
  }

  async function publicRow(token: string) {
    const row = await db.splitBill.findUnique({
      where: { publicToken: token },
      include: { ...include, user: { select: { name: true, currency: true } } },
    });
    if (!row) throw new AppError('NOT_FOUND', 'This link is not valid');
    return row;
  }

  function presentPublic(row: Awaited<ReturnType<typeof publicRow>>) {
    return {
      title: row.title,
      occurredAt: row.occurredAt.toISOString(),
      total: toNumber(row.total),
      currency: row.user.currency,
      taxPercent: percentOf(row.taxBasisPoints),
      servicePercent: percentOf(row.serviceBasisPoints),
      method: row.method,
      ownerName: row.user.name?.trim() || ANONYMOUS_OWNER,
      participants: row.participants.map((p) => ({
        id: p.id,
        name: p.name,
        share: toNumber(p.share),
        claimedPaid: p.claimedPaidAt !== null,
        settled: settledAtOf(p) !== null,
      })),
      items: row.items.map((item) => ({
        name: item.name,
        price: toNumber(item.price),
        quantity: item.quantity,
        assignees: item.assignees.map((a) => a.participantId),
      })),
    };
  }

  async function viewPublic(token: string) {
    return presentPublic(await publicRow(token));
  }

  async function claimPublic(token: string, participantId: string) {
    const row = await publicRow(token);
    const participant = row.participants.find((p) => p.id === participantId);
    if (!participant || participant.isMe) throw new AppError('NOT_FOUND', 'Participant not found');
    if (!participant.claimedPaidAt) {
      await db.splitParticipant.update({
        where: { id: participantId },
        data: { claimedPaidAt: new Date() },
      });
    }
    return presentPublic(await publicRow(token));
  }

  return {
    list,
    preview,
    create,
    rename,
    regenerateToken,
    remove,
    settleParticipant,
    viewPublic,
    claimPublic,
    get: async (userId: string, id: string) =>
      presentDetail(await ownedRow(userId, id), await currencyOf(userId)),
  };
}

export type SplitService = ReturnType<typeof createSplitService>;
