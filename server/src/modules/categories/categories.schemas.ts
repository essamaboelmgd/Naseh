import { z } from 'zod';
import { CATEGORY_ICONS, CATEGORY_TONES } from './defaults.js';

export const categoryKind = z.enum(['EXPENSE', 'INCOME']);
export const categoryIcon = z.enum(CATEGORY_ICONS);
export const categoryTone = z.enum(CATEGORY_TONES);

export const categoryRefSchema = z
  .object({
    id: z.uuid(),
    key: z.string().nullable(),
    name: z.string(),
    icon: categoryIcon,
    tone: categoryTone,
  })
  .meta({ id: 'CategoryRef' });

export const categorySchema = categoryRefSchema
  .extend({
    kind: categoryKind,
    parentId: z.uuid().nullable(),
    archived: z.boolean(),
    protected: z.boolean().describe('Needed by the app: can be renamed, not deleted or archived'),
  })
  .meta({ id: 'Category' });

export const categoryListResponse = z
  .object({ categories: z.array(categorySchema) })
  .meta({ id: 'CategoryList' });

const name = z.string().trim().min(1).max(30);

export const createCategoryBody = z
  .object({
    name,
    kind: categoryKind,
    icon: categoryIcon,
    tone: categoryTone,
    parentId: z.uuid().nullish().describe('Makes it a subcategory, one level deep'),
  })
  .meta({ id: 'CreateCategory' });

export const updateCategoryBody = z
  .object({
    name: name.optional(),
    icon: categoryIcon.optional(),
    tone: categoryTone.optional(),
    archived: z.boolean().optional(),
  })
  .meta({ id: 'UpdateCategory' });
