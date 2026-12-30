import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteHoldingsByIdTradesByTradeId,
  getHoldingsById,
  patchHoldingsByIdTradesByTradeId,
} from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { HoldingDetailPage } from './HoldingDetailPage';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  getHoldingsById: vi.fn(),
  patchHoldingsByIdTradesByTradeId: vi.fn(),
  deleteHoldingsByIdTradesByTradeId: vi.fn(),
}));
vi.mock('./TradeAccountField', () => ({ TradeAccountField: () => null }));

const trade = (
  id: string,
  type: 'BUY' | 'SELL',
  quantity: string,
  editable = true,
  amount = 1000_00,
) => ({
  id,
  type,
  accountId: null,
  quantity,
  amount,
  unitPrice: 100_00,
  realizedProfit: type === 'SELL' ? 0 : null,
  occurredAt: '2026-12-01T10:00:00.000Z',
  editable,
});
const holding = {
  id: 'h',
  kind: 'STOCK',
  name: 'CIB',
  symbol: 'COMI',
  quantity: '6',
  unitPrice: 100_00,
  value: 600_00,
  costBasis: 600_00,
  goldForm: null,
  redemption: null,
  closed: false,
  note: null,
};
const show = (trades: unknown[]) => {
  vi.mocked(getHoldingsById).mockImplementation(() => apiOk({ holding, trades, yields: [] }));
  renderWithApi(<HoldingDetailPage />);
};
const dialog = () => within(screen.getByRole('dialog'));

describe('correcting trades', () => {
  beforeEach(() => vi.resetAllMocks());

  it('sends only the changed total', async () => {
    vi.mocked(patchHoldingsByIdTradesByTradeId).mockImplementation(() => apiOk({}));
    show([trade('t1', 'BUY', '10')]);
    await userEvent.click(await screen.findByRole('button', { name: 'تعديل شراء 10' }));
    const price = dialog().getByDisplayValue('1000');
    await userEvent.clear(price);
    await userEvent.type(price, '1200');
    await userEvent.click(dialog().getByRole('button', { name: 'احفظ التعديل' }));
    await waitFor(() =>
      expect(patchHoldingsByIdTradesByTradeId).toHaveBeenCalledWith({
        path: { id: 'h', tradeId: 't1' },
        body: { totalAmount: 1200_00 },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asks before deleting and explains a refusal', async () => {
    vi.mocked(deleteHoldingsByIdTradesByTradeId).mockImplementation(() => apiFail('EXCEEDS_HELD'));
    show([trade('t1', 'BUY', '10')]);
    await userEvent.click(await screen.findByRole('button', { name: 'احذف شراء 10' }));
    expect(dialog().getByText(/مربوطة بحساب، رصيده هيتعدل/)).toBeInTheDocument();
    expect(deleteHoldingsByIdTradesByTradeId).not.toHaveBeenCalled();
    await userEvent.click(dialog().getByRole('button', { name: 'امسح نهائي' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('أكبر من الكمية المتاحة');
  });

  it('locks a trade the server cannot correct and says why', async () => {
    show([trade('t1', 'BUY', '10', false), trade('t2', 'SELL', '4')]);
    expect(await screen.findByRole('button', { name: 'تعديل بيع 4' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل شراء 10' })).toBeNull();
    expect(screen.getByText(/في صفقات مقفولة/)).toBeInTheDocument();
  });

  it('corrects the quantity of a gift that cost nothing', async () => {
    vi.mocked(patchHoldingsByIdTradesByTradeId).mockImplementation(() => apiOk({}));
    show([trade('t1', 'BUY', '10', true, 0)]);
    await userEvent.click(await screen.findByRole('button', { name: 'تعديل شراء 10' }));
    const quantity = dialog().getByDisplayValue('10');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '12');
    await userEvent.click(dialog().getByRole('button', { name: 'احفظ التعديل' }));
    await waitFor(() =>
      expect(patchHoldingsByIdTradesByTradeId).toHaveBeenCalledWith({
        path: { id: 'h', tradeId: 't1' },
        body: { quantity: '12' },
      }),
    );
  });
});
