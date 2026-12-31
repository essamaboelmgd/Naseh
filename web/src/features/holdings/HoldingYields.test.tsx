import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteHoldingsByIdRedemption,
  postHoldingsByIdRedeem,
  postHoldingsByIdYields,
  postHoldingsByIdYieldsByYieldIdCorrect,
  postHoldingsByIdYieldsByYieldIdVoid,
  type HoldingDetail,
} from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { HoldingYields } from './HoldingYields';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  deleteHoldingsByIdRedemption: vi.fn(),
  postHoldingsByIdRedeem: vi.fn(),
  postHoldingsByIdYields: vi.fn(),
  postHoldingsByIdYieldsByYieldIdCorrect: vi.fn(),
  postHoldingsByIdYieldsByYieldIdVoid: vi.fn(),
}));
vi.mock('./TradeAccountField', () => ({ TradeAccountField: () => null }));

const detail = (kind: 'CERTIFICATE' | 'FUND', over: object = {}) =>
  ({
    holding: { id: 'h', kind, closed: false, redemption: null, ...over },
    trades: [],
    yields: [
      {
        id: 'y',
        disposition: 'CASH',
        amount: 50_00,
        accountId: null,
        occurredAt: '2026-01-02T10:00:00.000Z',
      },
    ],
  }) as unknown as HoldingDetail;

const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const fill = (label: string, value: string) => userEvent.type(screen.getByLabelText(label), value);

describe('holding distributions', () => {
  beforeEach(() => vi.resetAllMocks());

  it('records a certificate distribution', async () => {
    vi.mocked(postHoldingsByIdYields).mockImplementation(() => apiOk({}));
    renderWithApi(<HoldingYields detail={detail('CERTIFICATE')} />);
    await press('تسجيل عائد فعلي');
    await fill('العائد الفعلي', '120');
    await press('تأكيد');
    await waitFor(() =>
      expect(postHoldingsByIdYields).toHaveBeenCalledWith({
        path: { id: 'h' },
        body: { disposition: 'CASH', amount: 120_00 },
      }),
    );
  });

  it('asks a fund for its current value when reinvesting a correction', async () => {
    vi.mocked(postHoldingsByIdYieldsByYieldIdCorrect).mockImplementation(() => apiOk({}));
    renderWithApi(<HoldingYields detail={detail('FUND')} />);
    await press(/^تعديل عائد/);
    await userEvent.click(screen.getByRole('checkbox', { name: 'إعادة الاستثمار' }));
    await press('تأكيد');
    expect(screen.getByRole('alert')).toHaveTextContent('راجع المبلغ والقيمة الحالية.');
    expect(postHoldingsByIdYieldsByYieldIdCorrect).not.toHaveBeenCalled();
    await fill('قيمة الصندوق الحالية المؤكدة', '1000');
    await press('تأكيد');
    await waitFor(() =>
      expect(postHoldingsByIdYieldsByYieldIdCorrect).toHaveBeenCalledWith({
        path: { id: 'h', yieldId: 'y' },
        body: { disposition: 'REINVESTED', amount: 50_00, manualValue: 1000_00 },
      }),
    );
  });

  it('voids only after confirmation', async () => {
    vi.mocked(postHoldingsByIdYieldsByYieldIdVoid).mockImplementation(() => apiOk({}));
    renderWithApi(<HoldingYields detail={detail('CERTIFICATE')} />);
    await press(/^مسح عائد/);
    await press('إلغاء');
    expect(postHoldingsByIdYieldsByYieldIdVoid).not.toHaveBeenCalled();
    await press(/^مسح عائد/);
    await press('تأكيد');
    await waitFor(() =>
      expect(postHoldingsByIdYieldsByYieldIdVoid).toHaveBeenCalledWith({
        path: { id: 'h', yieldId: 'y' },
        body: {},
      }),
    );
  });

  it('shows why a redemption was refused', async () => {
    vi.mocked(postHoldingsByIdRedeem).mockImplementation(() =>
      apiFail('EXCEEDS_PRINCIPAL', 'VALIDATION_FAILED', 400),
    );
    renderWithApi(<HoldingYields detail={detail('CERTIFICATE')} />);
    await press('استرداد أصل الشهادة');
    await fill('أصل المبلغ المسترد', '999999');
    await press('تأكيد');
    expect(await screen.findByRole('alert')).toHaveTextContent('أكبر من أصل الشهادة');
  });

  it('offers nothing new on a closed certificate that was not redeemed', () => {
    renderWithApi(<HoldingYields detail={detail('CERTIFICATE', { closed: true })} />);
    expect(screen.queryByRole('button', { name: 'تسجيل عائد فعلي' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'استرداد أصل الشهادة' })).toBeNull();
  });

  it('takes a redemption back only after a second press', async () => {
    vi.mocked(deleteHoldingsByIdRedemption).mockImplementation(() => apiOk({}));
    const redemption = { amount: 100_00, accountId: null };
    renderWithApi(<HoldingYields detail={detail('CERTIFICATE', { closed: true, redemption })} />);
    await press('ارجع في الاسترداد');
    expect(deleteHoldingsByIdRedemption).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('هترجع مفتوحة');
    await press('أكيد، ارجع في الاسترداد');
    await waitFor(() =>
      expect(deleteHoldingsByIdRedemption).toHaveBeenCalledWith({ path: { id: 'h' } }),
    );
  });
});
