import type { Notification } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { addLocalDays, dateKey, startOfToday } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { BudgetService } from '../budgets/budgets.service.js';

function present(row: Notification) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    link: row.link,
    read: row.readAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createNotificationService(db: Database, budgets: BudgetService) {
  async function sync(userId: string) {
    const today = startOfToday();
    const [budgetList, prices, recurring, appointments, reminders] = await Promise.all([
      budgets.list(userId),
      db.priceAlertEvent.findMany({
        where: { userId },
        orderBy: { occurredAt: 'desc' },
        take: 100,
      }),
      db.recurringPayment.findMany({
        where: { userId, archivedAt: null },
        select: {
          id: true,
          name: true,
          nextDueDate: true,
          remindDaysBefore: true,
        },
      }),
      db.task.findMany({
        where: {
          userId,
          kind: 'APPOINTMENT',
          completed: false,
          remindAt: null,
          dueAt: {
            gte: today,
            lt: addLocalDays(today, 1),
          },
        },
        select: { id: true, title: true, dueAt: true },
      }),
      db.task.findMany({
        where: { userId, completed: false, remindAt: { lte: new Date() } },
        select: { id: true, title: true, remindAt: true },
      }),
    ]);
    const entries = [
      ...budgetList.budgets
        .filter((budget) => budget.status !== 'ON_TRACK')
        .map((budget) => ({
          userId,
          sourceKey: `budget:${budget.id}:${budget.range.start}:${budget.status}`,
          kind: 'BUDGET' as const,
          title: budget.name,
          body: budget.status === 'OVER' ? 'عدّيت حد الميزانية' : 'قربت من حد الميزانية',
        })),
      ...prices.map((price) => ({
        userId,
        sourceKey: `price:${price.id}`,
        kind: 'PRICE' as const,
        title: price.symbol,
        body: 'السعر وصل للحد اللي حددته',
        createdAt: price.occurredAt,
      })),
      ...recurring
        .filter((item) => item.nextDueDate < addLocalDays(today, item.remindDaysBefore + 1))
        .map((item) => ({
          userId,
          sourceKey: `recurring:${item.id}:${dateKey(item.nextDueDate)}`,
          kind: 'REMINDER' as const,
          title: item.name,
          body: 'تذكير بموعد الدفعة',
        })),
      ...appointments.map((item) => ({
        userId,
        sourceKey: `appointment:${item.id}:${item.dueAt?.toISOString() ?? ''}`,
        kind: 'REMINDER' as const,
        title: item.title,
        body: 'عندك موعد النهارده',
      })),
      ...reminders.map((item) => ({
        userId,
        sourceKey: `task-reminder:${item.id}:${item.remindAt?.toISOString() ?? ''}`,
        kind: 'REMINDER' as const,
        title: item.title,
        body: 'ده التذكير اللي طلبته',
      })),
    ];
    if (entries.length) await db.notification.createMany({ data: entries, skipDuplicates: true });
  }

  const unread = (userId: string) =>
    db.notification.count({ where: { userId, readAt: null, dismissedAt: null } });

  async function list(userId: string) {
    await sync(userId);
    const [rows, unreadCount] = await Promise.all([
      db.notification.findMany({
        where: { userId, dismissedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      unread(userId),
    ]);
    return { items: rows.map(present), unreadCount };
  }
  async function read(userId: string, id: string) {
    await db.notification.updateMany({
      where: { id, userId, readAt: null, dismissedAt: null },
      data: { readAt: new Date() },
    });
    const row = await db.notification.findFirst({ where: { id, userId, dismissedAt: null } });
    if (!row) throw new AppError('NOT_FOUND', 'Notification not found');
    return present(row);
  }
  async function readAll(userId: string) {
    await sync(userId);
    await db.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { unreadCount: 0 };
  }

  /** Keeps the row as a tombstone: `sync` would otherwise announce the same event again. */
  async function remove(userId: string, id: string) {
    const { count } = await db.notification.updateMany({
      where: { id, userId, dismissedAt: null },
      data: { dismissedAt: new Date() },
    });
    if (count === 0) throw new AppError('NOT_FOUND', 'Notification not found');
  }

  async function removeRead(userId: string) {
    const { count } = await db.notification.updateMany({
      where: { userId, readAt: { not: null }, dismissedAt: null },
      data: { dismissedAt: new Date() },
    });
    return { count, unreadCount: await unread(userId) };
  }

  return { sync, list, read, readAll, remove, removeRead };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
