import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { Account } from '@/lib/api/client';
import { getPaymentMethods, savePaymentMethod } from './account-management-api';
import { PaymentMethodsPanel } from './PaymentMethodsPanel';
import { choose } from '@/test/choose';

vi.mock('./account-management-api', () => ({
  getPaymentMethods: vi.fn(),
  savePaymentMethod: vi.fn(),
  removePaymentMethod: vi.fn(),
}));
vi.mock('@/features/finance/hooks', () => ({
  FINANCE: 'finance',
  useInstitutions: () => ({ data: { institutions: [] } }),
}));

describe('payment methods', () => {
  it('saves a method linked to a bank account without a separate balance', async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({ paymentMethods: [] });
    vi.mocked(savePaymentMethod).mockResolvedValue({
      id: 'm',
      name: 'Wallet',
      accountId: 'a',
      institution: null,
    });
    const accounts = [{ id: 'a', name: 'Bank' }] as Account[];
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaymentMethodsPanel accounts={accounts} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ضيف وسيلة دفع' }));
    fireEvent.change(screen.getByLabelText('اسم وسيلة الدفع'), { target: { value: 'Wallet' } });
    choose(screen.getByLabelText('الحساب البنكي المرتبط'), 'Bank');
    fireEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(savePaymentMethod).toHaveBeenCalledWith(
        { name: 'Wallet', accountId: 'a', institution: null },
        undefined,
      ),
    );
  });
});
