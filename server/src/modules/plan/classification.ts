export type SpendingClass = 'ESSENTIALS' | 'WANTS';

const ESSENTIAL_KEYS = new Set([
  'groceries',
  'transport',
  'bills',
  'home',
  'health',
  'education',
  'telecom',
  'fees',
]);

interface CategoryNode {
  id: string;
  key: string | null;
  parentId: string | null;
}

/**
 * Needs versus wants for the 50/30/20 split. A subcategory follows its parent and
 * anything the app does not know (custom categories, "other") counts as a want. Paying
 * a bill or an installment is always a need and a subscription a want; see position.ts.
 */
export function spendingClassOf(
  categoryId: string | null,
  categories: Map<string, CategoryNode>,
): SpendingClass {
  const category = categoryId ? categories.get(categoryId) : undefined;
  const root = category?.parentId ? categories.get(category.parentId) : category;
  return root?.key && ESSENTIAL_KEYS.has(root.key) ? 'ESSENTIALS' : 'WANTS';
}
