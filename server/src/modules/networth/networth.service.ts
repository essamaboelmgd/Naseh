import type { Prisma } from '../../generated/prisma/client.js';
import type { z } from 'zod';
import { toNumber, ratioBp } from '../../lib/money.js';
import {
  addLocalDays,
  addLocalMonths,
  dateKey,
  localDate,
  startOfToday,
} from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import { summarizeCard } from '../accounts/card.js';
import type { AccountService } from '../accounts/accounts.service.js';
import { remainingOf } from '../debts/ledger.js';
import { formatQuantity, parseQuantity } from '../holdings/quantity.js';
import type { HoldingService } from '../holdings/holdings.service.js';
import { POUND_GRAMS } from '../holdings/gold.js';
import type { PriceBook } from '../prices/prices.service.js';
import type { RecurringService } from '../recurring/recurring.service.js';
import { allocateBasisPoints } from './allocation.js';
import type { assetClass, liabilityKind, netWorthRange } from './networth.schemas.js';

type AssetClass = z.output<typeof assetClass>;
type LiabilityKind = z.output<typeof liabilityKind>;
type Range = z.output<typeof netWorthRange>;

const CLASS_ORDER: AssetClass[] = [
  'GOLD',
  'CASH_BANK',
  'CERTIFICATE',
  'STOCK',
  'CRYPTO',
  'REAL_ESTATE',
  'OTHER',
  'RECEIVABLE',
];
const RANGE_MONTHS: Record<Exclude<Range, 'all'>, number> = { '1m': 1, '3m': 3, '6m': 6, '1y': 12 };
const MAX_SERIES_POINTS = 400;
/** A snapshot this close before the start of a range still counts as "at the start". */
const START_TOLERANCE_DAYS = 7;

interface LiabilityItem {
  kind: LiabilityKind;
  sourceId: string;
  name: string;
  amount: number;
  last4: string | null;
  personName: string | null;
  paidCount: number | null;
  totalCount: number | null;
  remainingCount: number | null;
  dueDate: string | null;
}

const liability = (
  item: Pick<LiabilityItem, 'kind' | 'sourceId' | 'name' | 'amount'> & Partial<LiabilityItem>,
): LiabilityItem => ({
  last4: null,
  personName: null,
  paidCount: null,
  totalCount: null,
  remainingCount: null,
  dueDate: null,
  ...item,
});

/** A Cairo day as the UTC midnight Postgres stores in a DATE column. */
const dayValue = (key: string) => new Date(`${key}T00:00:00.000Z`);

function thin<T>(points: T[]): T[] {
  if (points.length <= MAX_SERIES_POINTS) return points;
  const stride = Math.ceil(points.length / MAX_SERIES_POINTS);
  return points.filter((_, index) => (points.length - 1 - index) % stride === 0);
}

interface Dependencies {
  db: Database;
  accounts: AccountService;
  recurring: RecurringService;
  holdings: HoldingService;
  prices: PriceBook;
}

export function createNetWorthService({ db, accounts, recurring, holdings, prices }: Dependencies) {
  async function accountParts(
    userId: string,
    currency: string,
    now: Date,
    client: Prisma.TransactionClient,
  ) {
    const { accounts: rows } = await accounts.list(userId, false, client);
    const counted = rows.filter((row) => !row.excludeFromTotal);
    const sameCurrency = counted.filter((row) => row.currency === currency);
    const positive = sameCurrency.filter((row) => row.balance > 0);
    const items = sameCurrency
      .filter((row) => row.balance < 0)
      .map((row) =>
        liability({
          kind: row.kind === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'OVERDRAFT',
          sourceId: row.id,
          name: row.name,
          amount: -row.balance,
          last4: row.last4,
          dueDate:
            row.kind === 'CREDIT_CARD'
              ? summarizeCard(
                  {
                    creditLimit: row.creditLimit === null ? null : BigInt(row.creditLimit),
                    statementDay: row.statementDay,
                    dueDay: row.dueDay,
                    minPaymentPercent: row.minPaymentPercent,
                  },
                  BigInt(row.balance),
                  now,
                ).dueDate
              : null,
        }),
      );
    const others = new Map<string, number>();
    for (const row of counted.filter((entry) => entry.currency !== currency)) {
      others.set(row.currency, (others.get(row.currency) ?? 0) + row.balance);
    }
    return {
      cash: { total: positive.reduce((sum, row) => sum + row.balance, 0), count: positive.length },
      items,
      others: [...others].map(([code, total]) => ({ currency: code, total })),
    };
  }

  async function debtParts(userId: string, currency: string) {
    const rows = await db.debt.findMany({
      where: { userId, includeInNetWorth: true, currency },
      include: { payments: { select: { amount: true } }, person: { select: { name: true } } },
      orderBy: { occurredAt: 'asc' },
    });
    let receivable = { total: 0, count: 0 };
    const items: LiabilityItem[] = [];
    for (const row of rows) {
      const remaining = toNumber(remainingOf(row));
      if (remaining === 0) continue;
      if (row.direction === 'LENT') {
        receivable = { total: receivable.total + remaining, count: receivable.count + 1 };
        continue;
      }
      items.push(
        liability({
          kind: 'DEBT',
          sourceId: row.id,
          name: row.title,
          amount: remaining,
          personName: row.person.name,
          dueDate: row.dueAt ? dateKey(row.dueAt) : null,
        }),
      );
    }
    return { receivable, items };
  }

  async function installmentItems(userId: string, currency: string) {
    const plans = await recurring.installmentBalances(userId, currency);
    return plans.map((plan) =>
      liability({
        kind: 'INSTALLMENT',
        sourceId: plan.id,
        name: plan.name,
        amount: plan.remainingAmount,
        paidCount: plan.paidCount,
        totalCount: plan.totalCount,
        remainingCount: plan.remainingCount,
        dueDate: dateKey(plan.nextDueDate),
      }),
    );
  }

  /** Everything the user owns and owes right now. */
  async function position(userId: string, now: Date) {
    const market = await prices.market(now);
    const { user, cash, open } = await db.$transaction(
      async (tx) => {
        const user = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { currency: true },
        });
        const cash = await accountParts(userId, user.currency, now, tx);
        const open = await holdings.openHoldings(userId, market, tx);
        return { user, cash, open };
      },
      { isolationLevel: 'RepeatableRead' },
    );
    const [debt, installments] = await Promise.all([
      debtParts(userId, user.currency),
      installmentItems(userId, user.currency),
    ]);

    const totals = new Map<AssetClass, { total: number; count: number }>();
    const add = (key: AssetClass, total: number, count: number) => {
      const entry = totals.get(key) ?? { total: 0, count: 0 };
      totals.set(key, { total: entry.total + total, count: entry.count + count });
    };
    add('CASH_BANK', cash.cash.total, cash.cash.count);
    add('RECEIVABLE', debt.receivable.total, debt.receivable.count);
    let goldGrams = 0n;
    for (const holding of open) {
      add(holding.kind, holding.value, 1);
      const scaled = holding.kind === 'GOLD' ? parseQuantity(holding.quantity ?? '', 8) : null;
      if (scaled !== null)
        goldGrams += holding.goldForm === 'POUND' ? scaled * POUND_GRAMS : scaled;
    }

    const present = CLASS_ORDER.filter((key) => (totals.get(key)?.total ?? 0) > 0);
    const shares = allocateBasisPoints(present.map((key) => BigInt(totals.get(key)?.total ?? 0)));
    const allocation = present
      .map((key, index) => ({
        class: key,
        total: totals.get(key)?.total ?? 0,
        shareBp: shares[index] ?? 0,
        count: totals.get(key)?.count ?? 0,
        grams: key === 'GOLD' ? formatQuantity(goldGrams) : null,
      }))
      .sort((a, b) => b.total - a.total);

    const items = [...cash.items, ...debt.items, ...installments];
    const assetsTotal = allocation.reduce((sum, entry) => sum + entry.total, 0);
    const liabilitiesTotal = items.reduce((sum, item) => sum + item.amount, 0);
    return {
      currency: user.currency,
      assetsTotal,
      liabilitiesTotal,
      netWorth: assetsTotal - liabilitiesTotal,
      allocation,
      items,
      pricesStale: open.some(
        (holding) => holding.priceStatus === 'STALE' || holding.priceStatus === 'MISSING',
      ),
      otherCurrencies: cash.others,
    };
  }

  type Position = Awaited<ReturnType<typeof position>>;

  const saveSnapshot = (userId: string, day: string, state: Position) =>
    db.netWorthSnapshot.upsert({
      where: { userId_day: { userId, day: dayValue(day) } },
      create: {
        userId,
        day: dayValue(day),
        netWorth: BigInt(state.netWorth),
        assets: BigInt(state.assetsTotal),
        liabilities: BigInt(state.liabilitiesTotal),
      },
      update: {
        netWorth: BigInt(state.netWorth),
        assets: BigInt(state.assetsTotal),
        liabilities: BigInt(state.liabilitiesTotal),
      },
    });

  /**
   * Compares today with the last snapshot on or just before `start` (within a week), else
   * with the first one after it, so a long gap never stretches the comparison.
   */
  async function changeSince(userId: string, start: Date, today: string, current: number) {
    const startDay = dayValue(dateKey(start));
    const [before, after] = await Promise.all([
      db.netWorthSnapshot.findFirst({
        where: { userId, day: { lte: startDay } },
        orderBy: { day: 'desc' },
      }),
      db.netWorthSnapshot.findFirst({
        where: { userId, day: { gt: startDay } },
        orderBy: { day: 'asc' },
      }),
    ]);
    const tolerated = dayValue(dateKey(addLocalDays(start, -START_TOLERANCE_DAYS)));
    const baseline = before && before.day >= tolerated ? before : after;
    if (!baseline) return null;
    const since = baseline.day.toISOString().slice(0, 10);
    if (since === today) return null;
    const amount = current - toNumber(baseline.netWorth);
    return { amount, bp: ratioBp(BigInt(amount), baseline.netWorth), since };
  }

  function rangeStart(range: Range, today: Date) {
    if (range === 'all') return new Date(0);
    return addLocalMonths(today, -RANGE_MONTHS[range], localDate(today).day);
  }

  async function overview(userId: string, range: Range, now = new Date()) {
    const state = await position(userId, now);
    const today = dateKey(now);
    await saveSnapshot(userId, today, state);

    const todayStart = startOfToday(now);
    const start = rangeStart(range, todayStart);
    const [snapshots, change, monthChange] = await Promise.all([
      db.netWorthSnapshot.findMany({
        where: { userId, ...(range === 'all' ? {} : { day: { gte: dayValue(dateKey(start)) } }) },
        orderBy: { day: 'asc' },
      }),
      changeSince(userId, start, today, state.netWorth),
      changeSince(userId, rangeStart('1m', todayStart), today, state.netWorth),
    ]);

    return {
      currency: state.currency,
      asOf: now.toISOString(),
      netWorth: state.netWorth,
      assetsTotal: state.assetsTotal,
      liabilitiesTotal: state.liabilitiesTotal,
      range,
      change,
      monthChange,
      allocation: state.allocation,
      liabilities: { total: state.liabilitiesTotal, items: state.items },
      series: thin(
        snapshots.map((row) => ({
          date: row.day.toISOString().slice(0, 10),
          netWorth: toNumber(row.netWorth),
          assets: toNumber(row.assets),
          liabilities: toNumber(row.liabilities),
        })),
      ),
      pricesStale: state.pricesStale,
      otherCurrencies: state.otherCurrencies,
    };
  }

  /** The daily job: writes today's snapshot for every active user. Returns how many. */
  async function snapshotAll(now = new Date()) {
    const day = dateKey(now);
    let written = 0;
    for (let cursor: string | undefined; ;) {
      const users = await db.user.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { id: 'asc' },
        take: 100,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: { id: true },
      });
      if (users.length === 0) break;
      for (const user of users) {
        await saveSnapshot(user.id, day, await position(user.id, now));
        written += 1;
      }
      cursor = users.at(-1)?.id;
    }
    return written;
  }

  return { overview, snapshotAll, position };
}

export type NetWorthService = ReturnType<typeof createNetWorthService>;
