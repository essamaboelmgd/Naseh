import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  patchDebtsByIdPaymentsByPaymentId,
  postDebtsByIdPayments,
  type DebtDetail,
  type DebtPayment,
} from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { PaymentDialog } from './PaymentDialog';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  patchDebtsByIdPaymentsByPaymentId: vi.fn(),
  postDebtsByIdPayments: vi.fn(),
}));
vi.mock('@/features/finance/hooks', async (original) => ({
  ...(await original<typeof import('@/features/finance/hooks')>()),
  useAccounts: () => ({ data: { accounts: [] } }),
}));

const debt = {
  id: 'd1',
  direction: 'LENT',
  currency: 'EGP',
  remaining: 50_00,
  account: null,
  person: { id: 'p', name: 'علي' },
} as unknown as DebtDetail;
const payment = {
  id: 'p1',
  amount: 100_00,
  account: null,
  note: null,
  occurredAt: '2026-12-01T10:00:00.000Z',
} as unknown as DebtPayment;
const close = vi.fn();

const change = async (amount: string) => {
  renderWithApi(<PaymentDialog debt={debt} payment={payment} onClose={close} />);
  const field = screen.getByDisplayValue('100');
  await userEvent.clear(field);
  await userEvent.type(field, amount);
  await userEvent.click(screen.getByRole('button', { name: 'احفظ التعديل' }));
};

beforeEach(() => vi.resetAllMocks());

it('lets a payment grow into what is left of the debt, and sends only the amount', async () => {
  vi.mocked(patchDebtsByIdPaymentsByPaymentId).mockImplementation(() => apiOk({}));
  await change('150');
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(patchDebtsByIdPaymentsByPaymentId).toHaveBeenCalledWith({
    path: { id: 'd1', paymentId: 'p1' },
    body: { amount: 150_00 },
  });
});

it('refuses more than the debt before asking the server', async () => {
  await change('151');
  expect(screen.getByText('المبلغ أكبر من اللي فاضل.')).toBeInTheDocument();
  expect(patchDebtsByIdPaymentsByPaymentId).not.toHaveBeenCalled();
});

it('explains a payment that was partly refunded', async () => {
  vi.mocked(patchDebtsByIdPaymentsByPaymentId).mockImplementation(() => apiFail('BELOW_REFUNDED'));
  await change('20');
  expect(await screen.findByRole('alert')).toHaveTextContent('المبلغ أقل من اللي اترد');
  expect(close).not.toHaveBeenCalled();
});

it('records one payment when Enter is pressed twice', async () => {
  vi.mocked(postDebtsByIdPayments).mockReturnValue(new Promise(() => undefined) as never);
  renderWithApi(<PaymentDialog debt={debt} onClose={close} />);
  await userEvent.type(screen.getByLabelText('المبلغ'), '{Enter}');
  await waitFor(() => expect(postDebtsByIdPayments).toHaveBeenCalledTimes(1));
  await userEvent.type(screen.getByLabelText('المبلغ'), '{Enter}');
  expect(postDebtsByIdPayments).toHaveBeenCalledTimes(1);
});
