import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveDraft } from '@/features/offline/draft-store';
import { useTransactionForm } from './use-transaction-form';

const create = vi.fn();
vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({ data: { user: { id: 'user-1' } } }),
}));
vi.mock('@/features/finance/hooks', () => ({
  useAccounts: () => ({ data: { accounts: [{ id: 'account-1', name: 'Cash', currency: 'EGP' }] } }),
  useCategories: () => ({ data: { categories: [{ id: 'category-1', name: 'Food' }] } }),
  useCreateTransaction: () => ({ mutate: create, isPending: false }),
  useUpdateTransaction: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/offline/draft-store', () => ({ saveDraft: vi.fn() }));
vi.mock('@/features/offline/use-online', () => ({ useOnline: () => false }));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient();
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  onlineManager.setOnline(true);
  vi.clearAllMocks();
});

describe('offline transaction form', () => {
  it('stores a validated draft while offline without creating a transaction', async () => {
    onlineManager.setOnline(false);
    const done = vi.fn();
    const { result } = renderHook(() => useTransactionForm({}, done), { wrapper });
    act(() => {
      result.current.set('amount', '12.50');
      result.current.set('categoryId', 'category-1');
    });
    act(() => result.current.saveDraft());
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    const [userId, transaction, labels] = vi.mocked(saveDraft).mock.calls[0] ?? [];
    expect(userId).toBe('user-1');
    expect(transaction).toMatchObject({
      type: 'EXPENSE',
      accountId: 'account-1',
      categoryId: 'category-1',
      amount: 1250,
    });
    expect(transaction?.occurredAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(labels).toEqual({ account: 'Cash', category: 'Food', currency: 'EGP' });
    act(() => result.current.submit());
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps invalid drafts local to the form', () => {
    const { result } = renderHook(() => useTransactionForm({}, vi.fn()), { wrapper });
    act(() => result.current.saveDraft());
    expect(result.current.errors.amount).toBeTruthy();
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it('does not save a draft with an unavailable account', () => {
    const { result } = renderHook(
      () => useTransactionForm({ accountId: 'missing-account' }, vi.fn()),
      { wrapper },
    );
    act(() => {
      result.current.set('amount', '12.50');
      result.current.set('categoryId', 'category-1');
    });
    act(() => result.current.saveDraft());
    expect(result.current.errors.accountId).toBeTruthy();
    expect(saveDraft).not.toHaveBeenCalled();
  });
});
