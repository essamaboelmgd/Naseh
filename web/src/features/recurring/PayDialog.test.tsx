import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Recurring } from '@/lib/api/client';
import { PayDialog } from './PayDialog';

const mutate = vi.hoisted(() => vi.fn());

vi.mock('@/features/finance/hooks', () => ({
  useAccounts: () => ({
    data: { accounts: [{ id: 'cash', name: 'المحفظة', currency: 'EGP' }] },
  }),
  usePayRecurring: () => ({ mutate, isPending: false, error: null }),
}));

const bill = {
  id: 'bill',
  name: 'كهربا',
  amount: 30_000,
  currency: 'EGP',
  account: { id: 'cash', name: 'المحفظة' },
} as unknown as Recurring;

const payButton = () => screen.getByRole('button', { name: 'ادفع', hidden: true });

describe('PayDialog', () => {
  beforeEach(() => mutate.mockReset());

  it('pays the amount that is already filled in', async () => {
    render(<PayDialog item={bill} onClose={vi.fn()} />);

    await userEvent.click(payButton());

    expect(mutate).toHaveBeenCalledWith(
      { id: 'bill', body: { accountId: 'cash', amount: 30_000 } },
      expect.anything(),
    );
    expect(screen.queryByText('اكتب مبلغ أكبر من صفر.')).not.toBeInTheDocument();
  });

  it('asks for an amount when the field is empty', async () => {
    render(<PayDialog item={bill} onClose={vi.fn()} />);

    await userEvent.clear(screen.getByLabelText('المبلغ'));
    await userEvent.click(payButton());

    expect(screen.getByText('اكتب مبلغ أكبر من صفر.')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });
});
