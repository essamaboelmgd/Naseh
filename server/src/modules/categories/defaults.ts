export const CATEGORY_ICONS = [
  'food',
  'cart',
  'bag',
  'car',
  'bolt',
  'home',
  'heart',
  'book',
  'game',
  'phone',
  'gift',
  'repeat',
  'receipt',
  'dots',
  'bank',
  'briefcase',
  'chart',
  'coffee',
  'plane',
  'shirt',
  'baby',
  'paw',
  'tools',
  'sparkles',
] as const;

export const CATEGORY_TONES = [
  'green',
  'blue',
  'orange',
  'amber',
  'pink',
  'violet',
  'teal',
  'red',
  'gray',
] as const;

export type CategoryIcon = (typeof CATEGORY_ICONS)[number];
export type CategoryTone = (typeof CATEGORY_TONES)[number];

interface DefaultCategory {
  key: string;
  name: string;
  kind: 'EXPENSE' | 'INCOME';
  icon: CategoryIcon;
  tone: CategoryTone;
}

/** Keys the server relies on. Categories with these keys can be renamed but not deleted. */
export const OTHER_CATEGORY = { EXPENSE: 'other_expense', INCOME: 'other_income' } as const;
export const FEES_CATEGORY = 'fees';

export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { key: 'food', name: 'أكل وطلبات', kind: 'EXPENSE', icon: 'food', tone: 'orange' },
  { key: 'groceries', name: 'سوبرماركت', kind: 'EXPENSE', icon: 'cart', tone: 'green' },
  { key: 'transport', name: 'مواصلات', kind: 'EXPENSE', icon: 'car', tone: 'amber' },
  { key: 'bills', name: 'فواتير', kind: 'EXPENSE', icon: 'bolt', tone: 'violet' },
  { key: 'home', name: 'البيت', kind: 'EXPENSE', icon: 'home', tone: 'blue' },
  { key: 'shopping', name: 'تسوق', kind: 'EXPENSE', icon: 'bag', tone: 'pink' },
  { key: 'health', name: 'صحة', kind: 'EXPENSE', icon: 'heart', tone: 'red' },
  { key: 'fun', name: 'ترفيه', kind: 'EXPENSE', icon: 'game', tone: 'teal' },
  { key: 'education', name: 'تعليم', kind: 'EXPENSE', icon: 'book', tone: 'blue' },
  { key: 'telecom', name: 'موبايل ونت', kind: 'EXPENSE', icon: 'phone', tone: 'violet' },
  { key: 'gifts', name: 'هدايا ومناسبات', kind: 'EXPENSE', icon: 'gift', tone: 'pink' },
  { key: 'subscriptions', name: 'اشتراكات', kind: 'EXPENSE', icon: 'repeat', tone: 'teal' },
  { key: FEES_CATEGORY, name: 'رسوم', kind: 'EXPENSE', icon: 'receipt', tone: 'gray' },
  { key: OTHER_CATEGORY.EXPENSE, name: 'أخرى', kind: 'EXPENSE', icon: 'dots', tone: 'gray' },
  { key: 'salary', name: 'مرتب', kind: 'INCOME', icon: 'bank', tone: 'blue' },
  { key: 'freelance', name: 'شغل حر', kind: 'INCOME', icon: 'briefcase', tone: 'green' },
  { key: 'gift_income', name: 'هدية', kind: 'INCOME', icon: 'gift', tone: 'pink' },
  { key: 'investment', name: 'استثمار', kind: 'INCOME', icon: 'chart', tone: 'green' },
  { key: OTHER_CATEGORY.INCOME, name: 'أخرى', kind: 'INCOME', icon: 'dots', tone: 'gray' },
];

/** Nested-create payload used wherever a user row is created. */
export const defaultCategoriesCreate = () => ({
  create: DEFAULT_CATEGORIES.map((category, index) => ({ ...category, sortOrder: index })),
});
