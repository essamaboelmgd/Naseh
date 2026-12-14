import type { Category } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import type { z } from 'zod';
import type { createCategoryBody, updateCategoryBody } from './categories.schemas.js';
import { FEES_CATEGORY, OTHER_CATEGORY, type CategoryIcon, type CategoryTone } from './defaults.js';

const PROTECTED_KEYS = new Set<string>([
  OTHER_CATEGORY.EXPENSE,
  OTHER_CATEGORY.INCOME,
  FEES_CATEGORY,
]);

export const isProtected = (category: Pick<Category, 'key'>) =>
  category.key !== null && PROTECTED_KEYS.has(category.key);

export function presentCategoryRef(category: Category) {
  return {
    id: category.id,
    key: category.key,
    name: category.name,
    icon: category.icon as CategoryIcon,
    tone: category.tone as CategoryTone,
  };
}

function presentCategory(category: Category) {
  return {
    ...presentCategoryRef(category),
    kind: category.kind,
    parentId: category.parentId,
    archived: category.archivedAt !== null,
    protected: isProtected(category),
  };
}

export function createCategoryService(db: Database) {
  async function owned(userId: string, id: string) {
    const category = await db.category.findFirst({ where: { id, userId } });
    if (!category) throw new AppError('NOT_FOUND', 'Category not found');
    return category;
  }

  async function byKey(userId: string, key: string) {
    return db.category.findUniqueOrThrow({ where: { userId_key: { userId, key } } });
  }

  async function list(userId: string) {
    const categories = await db.category.findMany({
      where: { userId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { categories: categories.map(presentCategory) };
  }

  async function create(userId: string, input: z.output<typeof createCategoryBody>) {
    if (input.parentId) {
      const parent = await owned(userId, input.parentId);
      if (parent.parentId) {
        throw new AppError('VALIDATION_FAILED', 'Subcategories go one level deep', {
          field: 'parentId',
        });
      }
      if (parent.kind !== input.kind) {
        throw new AppError('VALIDATION_FAILED', 'A subcategory has the same kind as its parent', {
          field: 'kind',
        });
      }
    }
    const count = await db.category.count({ where: { userId } });
    const category = await db.category.create({
      data: { userId, ...input, parentId: input.parentId ?? null, sortOrder: count },
    });
    return presentCategory(category);
  }

  async function update(userId: string, id: string, input: z.output<typeof updateCategoryBody>) {
    const current = await owned(userId, id);
    const { archived, ...rest } = input;
    if (archived && isProtected(current)) {
      throw new AppError('CONFLICT', 'This category is needed and cannot be archived');
    }
    const category = await db.category.update({
      where: { id },
      data: {
        ...rest,
        ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
      },
    });
    return presentCategory(category);
  }

  /** Transactions move to the parent, or to "other" for a top-level category. */
  async function remove(userId: string, id: string) {
    const category = await owned(userId, id);
    if (isProtected(category)) {
      throw new AppError('CONFLICT', 'This category is needed and cannot be deleted');
    }
    const target = category.parentId
      ? await owned(userId, category.parentId)
      : await byKey(userId, OTHER_CATEGORY[category.kind]);
    const children = await db.category.findMany({ where: { parentId: id }, select: { id: true } });
    await db.$transaction([
      db.transaction.updateMany({
        where: { userId, categoryId: { in: [id, ...children.map((child) => child.id)] } },
        data: { categoryId: target.id },
      }),
      db.category.delete({ where: { id } }),
    ]);
  }

  return { owned, byKey, list, create, update, remove };
}

export type CategoryService = ReturnType<typeof createCategoryService>;
