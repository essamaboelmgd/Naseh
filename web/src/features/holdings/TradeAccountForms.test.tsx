import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Holding } from '@/lib/api/client';
import { HoldingDialog } from './HoldingDialog';
import { choose } from '@/test/choose';
import { TradeDialog } from './TradeDialog';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  trade: vi.fn(),
  currency: 'EGP',
  stocksOpen: true,
}));

vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({ data: { user: { currency: mocks.currency } } }),
}));
vi.mock('@/features/finance/hooks', () => ({
  useAccounts: () => ({
    data: {
      accounts: [
        { id: 'cash', name: 'Cash', currency: 'EGP', archived: false },
        { id: 'usd', name: 'USD', currency: 'USD', archived: false },
        { id: 'old', name: 'Old', currency: 'EGP', archived: true },
      ],
    },
  }),
}));
vi.mock('./stocks-open', () => ({ useStocksOpen: () => mocks.stocksOpen }));
vi.mock('./hooks', () => ({
  useCreateHolding: () => ({ mutate: mocks.create, reset: vi.fn() }),
  useUpdateHolding: () => ({ mutate: vi.fn() }),
  useTrade: () => ({ mutate: mocks.trade }),
  useUpdateTrade: () => ({ mutate: vi.fn() }),
  usePrices: () => ({ data: { prices: [] } }),
}));

const stock = {
  id: 'holding',
  kind: 'STOCK',
  name: 'CIB',
  symbol: 'COMI',
  quantity: '40',
  unitPrice: 8400,
  goldForm: null,
} as Holding;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.currency = 'EGP';
  mocks.stocksOpen = true;
});

describe('stocks before they open', () => {
  it('shows them as coming soon and does not let them be picked', () => {
    mocks.stocksOpen = false;
    render(<HoldingDialog onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: /سهم.*قريبًا/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'دهب' })).toBeEnabled();
  });
});

describe('optional trade account', () => {
  it('sends an active EGP account when creating a stock holding', () => {
    render(<HoldingDialog initialKind="STOCK" onClose={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('السهم'));
    fireEvent.change(screen.getByRole('combobox', { name: 'ابحث' }), { target: { value: 'comi' } });
    fireEvent.click(screen.getByRole('option', { name: /COMI/ }));
    fireEvent.change(screen.getByLabelText('عدد الأسهم'), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('اللي دفعته'), { target: { value: '3220' } });
    const account = screen.getByLabelText('الحساب اللي دفعت منه (اختياري)');
    fireEvent.click(account);
    expect(screen.queryByRole('option', { name: 'USD' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Old' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Cash' }));
    fireEvent.click(screen.getByRole('button', { name: 'ضيف الأصل' }));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'STOCK', accountId: 'cash', totalCost: 322000 }),
      expect.any(Object),
    );
  });

  it('sends the selected account for a sale', () => {
    render(<TradeDialog holding={stock} type="SELL" onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('الكمية اللي بعتها'), { target: { value: '10' } });
    choose(screen.getByLabelText('الحساب اللي هيدخله المبلغ (اختياري)'), 'Cash');
    fireEvent.click(screen.getByRole('button', { name: 'سجّل البيع' }));
    expect(mocks.trade).toHaveBeenCalledWith(
      { id: 'holding', body: { accountId: 'cash', quantity: '10', unitPrice: 8400 } },
      expect.any(Object),
    );
  });

  it('omits the account for an unlinked purchase and disables linking for a non-EGP profile', () => {
    mocks.currency = 'USD';
    render(<TradeDialog holding={stock} type="BUY" onClose={vi.fn()} />);
    expect(screen.getByLabelText('الحساب اللي دفعت منه (اختياري)')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('الكمية اللي اشتريتها'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'سجّل الشراء' }));
    expect(mocks.trade).toHaveBeenCalledWith(
      { id: 'holding', body: { quantity: '10', unitPrice: 8400 } },
      expect.any(Object),
    );
  });
});
