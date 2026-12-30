import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteCategoriesById,
  getCategories,
  patchCategoriesById,
  postCategories,
  type Category,
} from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { CategoriesPage } from './CategoriesPage';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  getCategories: vi.fn(),
  postCategories: vi.fn(),
  patchCategoriesById: vi.fn(),
  deleteCategoriesById: vi.fn(),
}));

const category = (over: Partial<Category>): Category => ({
  id: 'food',
  key: null,
  name: 'أكل برا',
  icon: 'food',
  tone: 'orange',
  kind: 'EXPENSE',
  parentId: null,
  archived: false,
  protected: false,
  ...over,
});

const list = [
  category({}),
  category({ id: 'cafe', name: 'قهاوي', parentId: 'food' }),
  category({ id: 'other', key: 'other_expense', name: 'أخرى', protected: true }),
  category({ id: 'pay', name: 'مرتب', kind: 'INCOME' }),
];

const button = (name: string) => screen.findByRole('button', { name });

describe('categories page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCategories).mockImplementation(() => apiOk({ categories: list }));
  });

  it('lists both kinds and offers no delete on a built-in category', async () => {
    renderWithApi(<CategoriesPage />);
    const income = await screen.findByRole('list', { name: 'فئات الدخل' });
    expect(within(income).getByText('مرتب')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'مسح أخرى' })).toBeNull();
    expect(screen.getByRole('button', { name: 'تعديل أخرى' })).toBeVisible();
  });

  it('adds a subcategory under its parent', async () => {
    vi.mocked(postCategories).mockImplementation(() => apiOk(list[1]));
    renderWithApi(<CategoriesPage />);
    await userEvent.click(await button('ضيف فئة فرعية في أكل برا'));
    await userEvent.type(screen.getByLabelText('اسم الفئة'), 'دليفري');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(postCategories).toHaveBeenCalledWith({
        body: { name: 'دليفري', kind: 'EXPENSE', icon: 'food', tone: 'orange', parentId: 'food' },
      }),
    );
  });

  it('edits the colour, icon and archive flag without resending an unchanged name', async () => {
    vi.mocked(patchCategoriesById).mockImplementation(() => apiOk(list[0]));
    renderWithApi(<CategoriesPage />);
    await userEvent.click(await button('تعديل أكل برا'));
    await userEvent.click(screen.getByRole('button', { name: 'أزرق' }));
    await userEvent.click(screen.getByRole('button', { name: 'قهوة' }));
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(patchCategoriesById).toHaveBeenCalledWith({
        path: { id: 'food' },
        body: { icon: 'coffee', tone: 'blue', archived: true },
      }),
    );
  });

  it('says where the transactions go and does nothing when cancelled', async () => {
    renderWithApi(<CategoriesPage />);
    await userEvent.click(await button('مسح قهاوي'));
    expect(screen.getByRole('dialog')).toHaveTextContent('لفئة "أكل برا"');
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(deleteCategoriesById).not.toHaveBeenCalled();
  });

  it('keeps the confirmation open and shows the server refusal', async () => {
    vi.mocked(deleteCategoriesById).mockImplementation(() => apiFail('OTHER_REASON'));
    renderWithApi(<CategoriesPage />);
    await userEvent.click(await button('مسح أكل برا'));
    expect(screen.getByRole('dialog')).toHaveTextContent('لفئة "أخرى"');
    await userEvent.click(screen.getByRole('button', { name: 'امسح الفئة' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('مينفعش تعمل كده دلوقتي.');
  });
});
