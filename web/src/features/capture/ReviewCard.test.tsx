import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Account, CaptureCandidate, Category } from '@/lib/api/client';
import { ReviewCard } from './ReviewCard';

const item: CaptureCandidate = {
  id: 'candidate',
  source: 'STATEMENT',
  status: 'PENDING',
  type: 'EXPENSE',
  amount: 18500,
  currency: 'EGP',
  occurredAt: '2026-12-01T10:00:00.000Z',
  title: 'طلبات',
  sender: null,
  accountId: 'account',
  transactionId: null,
  balanceAfter: null,
  counterparty: null,
  createdAt: '2026-12-01T10:00:00.000Z',
};
const account = { id: 'account', name: 'CIB', currency: 'EGP', archived: false } as Account;
const categories = [
  { id: 'food', name: 'أكل', kind: 'EXPENSE', icon: 'food', archived: false },
  { id: 'salary', name: 'مرتب', kind: 'INCOME', icon: 'bank', archived: false },
] as Category[];

describe('ReviewCard', () => {
  it('requires an explicit category and confirms the imported account and amount', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(
      <ReviewCard
        item={item}
        accounts={[account]}
        categories={categories}
        busy={false}
        onConfirm={onConfirm}
        onDismiss={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'أكّد وسجّل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'مرتب' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'أكل' }));
    expect(screen.getByText('الحساب · CIB')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'أكّد وسجّل' }));
    expect(onConfirm).toHaveBeenCalledWith({
      type: 'EXPENSE',
      accountId: 'account',
      categoryId: 'food',
      amount: 18500,
      title: 'طلبات',
      occurredAt: item.occurredAt,
    });
  });

  it('does not confirm without an active account in the candidate currency', () => {
    render(
      <ReviewCard
        item={item}
        accounts={[{ ...account, archived: true }]}
        categories={categories}
        busy={false}
        onConfirm={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    expect(screen.getByText('محتاج حساب نشط بنفس العملة.')).toBeVisible();
  });
});
