import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteTransactionsById, type Transaction } from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { DetailActions } from './DetailActions';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  deleteTransactionsById: vi.fn(),
}));

vi.mock('./record-context', () => ({ useRecord: () => vi.fn() }));

const expense = {
  id: 't1',
  type: 'EXPENSE',
  amount: 100_00,
  refundedAmount: 0,
  debt: null,
  managedBy: null,
} as unknown as Transaction;
const onClose = vi.fn();
const remove = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'امسح' }));
  await userEvent.click(screen.getByRole('button', { name: 'أكيد، امسحها' }));
};

describe('deleting a transaction', () => {
  beforeEach(() => vi.resetAllMocks());

  it('deletes on the second press only', async () => {
    vi.mocked(deleteTransactionsById).mockImplementation(() => apiOk(undefined));
    renderWithApi(<DetailActions transaction={expense} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'امسح' }));
    expect(deleteTransactionsById).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'أكيد، امسحها' }));
    expect(deleteTransactionsById).toHaveBeenCalledWith({ path: { id: 't1' } });
  });

  it.each([
    ['MANAGED_BY_SPLIT', 'افتح الفواتير المتقسمة', '/splits'],
    ['MANAGED_BY_RECURRING', 'افتح الالتزامات', '/recurring'],
  ])('points to where %s is undone and removes the delete button', async (reason, name, to) => {
    vi.mocked(deleteTransactionsById).mockImplementation(() => apiFail(reason));
    renderWithApi(<DetailActions transaction={expense} onClose={onClose} />);
    await remove();
    expect(await screen.findByRole('link', { name })).toHaveAttribute('href', to);
    expect(screen.queryByRole('button', { name: /امسح/ })).toBeNull();
  });

  it.each([
    ['DEBT', 'افتح الديون', '/debts'],
    ['RECURRING', 'افتح الالتزامات', '/recurring'],
    ['SPLIT', 'افتح الفواتير المتقسمة', '/splits'],
  ] as const)('shows %s ownership before trying delete', (manager, name, to) => {
    renderWithApi(
      <DetailActions transaction={{ ...expense, managedBy: manager }} onClose={onClose} />,
    );
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', to);
    expect(screen.queryByRole('button', { name: /امسح/ })).toBeNull();
    expect(deleteTransactionsById).not.toHaveBeenCalled();
  });

  it('keeps edit and refund for a bill payment and a split, not for a debt', () => {
    const show = (transaction: Partial<Transaction>) =>
      renderWithApi(
        <DetailActions transaction={{ ...expense, ...transaction }} onClose={onClose} />,
      );
    for (const managedBy of ['RECURRING', 'SPLIT'] as const) {
      const { unmount } = show({ managedBy });
      expect(screen.getByRole('button', { name: 'تعديل' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'استرجاع' })).toBeInTheDocument();
      unmount();
    }
    show({ managedBy: 'DEBT', debt: { id: 'd1' } as Transaction['debt'] });
    expect(screen.queryByRole('button', { name: 'تعديل' })).toBeNull();
    expect(screen.getByRole('link', { name: 'افتح الدين' })).toHaveAttribute('href', '/debts/d1');
  });
});
