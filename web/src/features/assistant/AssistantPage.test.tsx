import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { ApiError } from '@/lib/api/client';
import { AssistantPage } from './AssistantPage';
import { assistantApi, type AssistantAction } from './assistant-api';

vi.mock('@/features/finance/hooks', () => ({
  FINANCE: 'finance',
  useAccounts: () => ({ data: undefined }),
  useCategories: () => ({ data: undefined }),
}));
vi.mock('./assistant-api', () => ({
  assistantApi: {
    ask: vi.fn(),
    confirm: vi.fn(),
    undo: vi.fn(),
    context: vi.fn(),
    history: vi.fn(),
    clearHistory: vi.fn(),
  },
}));

const action: AssistantAction = {
  id: 'action-1',
  status: 'PENDING',
  transaction: {
    type: 'EXPENSE',
    accountId: 'account-1',
    categoryId: 'category-1',
    amount: 6500,
    currency: 'EGP',
    title: 'قهوة',
    occurredAt: '2026-12-19T10:00:00.000Z',
  },
  transactionId: null,
  createdAt: '2026-12-19T10:00:00.000Z',
  expiresAt: '2099-12-19T10:15:00.000Z',
};

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AssistantPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function sendQuestion(question: string) {
  const user = userEvent.setup();
  await waitFor(() => {
    expect(screen.getByRole('textbox', { name: 'سؤالك لناصح' })).toBeEnabled();
  });
  await user.type(screen.getByRole('textbox', { name: 'سؤالك لناصح' }), question);
  await user.click(screen.getByRole('button', { name: 'راجع الإرسال' }));
  expect(screen.getByRole('button', { name: 'وافق وابعت' })).toBeDisabled();
  await user.click(screen.getByRole('checkbox', { name: 'أوافق على إرسال البيانات دي' }));
  await user.click(screen.getByRole('button', { name: 'وافق وابعت' }));
  return user;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(assistantApi.context).mockResolvedValue({
    enabled: true,
    currency: 'EGP',
    period: { start: action.createdAt, end: action.expiresAt },
    income: 10000,
    spending: 5000,
    safeToSpend: { availableToday: 1000, dailyAllowance: 1500, status: 'OK' },
  });
  vi.mocked(assistantApi.history).mockResolvedValue({ items: [] });
});

describe('Ask Naseh', () => {
  it('requires consent, then explicit confirmation and undo for a proposal', async () => {
    vi.mocked(assistantApi.ask).mockResolvedValue({ reply: 'راجع العملية دي', action });
    vi.mocked(assistantApi.confirm).mockResolvedValue({
      ...action,
      status: 'CONFIRMED',
      transactionId: 'tx-1',
    });
    vi.mocked(assistantApi.undo).mockResolvedValue({
      ...action,
      status: 'UNDONE',
      transactionId: 'tx-1',
    });
    renderPage();
    const user = await sendQuestion('سجل قهوة 65');
    expect(await screen.findByText('راجع العملية دي')).toBeVisible();
    expect(assistantApi.ask).toHaveBeenCalledWith('سجل قهوة 65', false, []);
    expect(assistantApi.confirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'وافق وسجّل العملية' }));
    await user.click(await screen.findByRole('button', { name: 'تراجع عن التسجيل' }));
    expect(await screen.findByText('تم التراجع عن التسجيل.')).toBeVisible();
    expect(assistantApi.confirm).toHaveBeenCalledWith('action-1');
    expect(assistantApi.undo).toHaveBeenCalledWith('action-1');
  });

  it('keeps conversations in page memory and restores the selected exchange', async () => {
    vi.mocked(assistantApi.ask).mockResolvedValue({ reply: 'إجابة أولى', action: null });
    renderPage();
    const user = await sendQuestion('سؤال أول');
    expect(await screen.findByText('إجابة أولى')).toBeVisible();
    const history = screen.getByRole('complementary', { name: 'المحادثات' });
    await user.click(within(history).getByRole('button', { name: 'محادثة جديدة' }));
    expect(screen.queryByText('إجابة أولى')).not.toBeInTheDocument();
    await user.click(within(history).getByRole('button', { name: 'سؤال أول' }));
    expect(screen.getByText('إجابة أولى')).toBeVisible();
  });

  it('shows provider unavailable and preserves the draft for retry', async () => {
    vi.mocked(assistantApi.ask).mockRejectedValue(
      new ApiError(503, 'PROVIDER_DISABLED', 'disabled'),
    );
    renderPage();
    const user = await sendQuestion('سؤال');
    expect(await screen.findByRole('status')).toHaveTextContent('خدمة ناصح مش متاحة');
    expect(screen.getByRole('textbox', { name: 'سؤالك لناصح' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'جرّب تاني' }));
    expect(screen.getByRole('textbox', { name: 'سؤالك لناصح' })).toHaveValue('سؤال');
  });

  it('shows the sent bubble before the reply and offers Premium for a plan limit', async () => {
    let rejectAsk: (error: Error) => void = () => {};
    vi.mocked(assistantApi.ask).mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectAsk = reject;
        }),
    );
    renderPage();
    await sendQuestion('سؤال بريميوم');
    expect(await within(screen.getByRole('log')).findByText('سؤال بريميوم')).toBeVisible();
    expect(screen.queryByText('اسأل ناصح متاح مع بريميوم.')).not.toBeInTheDocument();
    rejectAsk(new ApiError(402, 'PLAN_LIMIT_REACHED', 'limit'));
    expect(await screen.findByText('اسأل ناصح متاح مع بريميوم.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'شوف بريميوم' })).toHaveAttribute(
      'href',
      '/subscription',
    );
    expect(within(screen.getByRole('log')).getByText('سؤال بريميوم')).toBeVisible();
  });

  it('previews the shared context and only retains a question when opted in', async () => {
    vi.mocked(assistantApi.ask).mockResolvedValue({ reply: 'تمام', action: null });
    renderPage();
    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'سؤالك لناصح' })).toBeEnabled();
    });
    await user.type(screen.getByRole('textbox', { name: 'سؤالك لناصح' }), 'سؤال خاص');
    await user.click(screen.getByRole('button', { name: 'راجع الإرسال' }));
    const preview = await screen.findByText('معاينة الملخص المالي المرسل');
    await user.click(preview);
    const remember = screen.getByRole('checkbox', { name: /احفظ السؤال/ });
    expect(remember).not.toBeChecked();
    await user.click(remember);
    await user.click(screen.getByRole('checkbox', { name: 'أوافق على إرسال البيانات دي' }));
    await user.click(screen.getByRole('button', { name: 'وافق وابعت' }));
    expect(await screen.findByText('تمام')).toBeVisible();
    expect(assistantApi.ask).toHaveBeenCalledWith('سؤال خاص', true, []);
  });

  it('restores retained exchanges and requires confirmation to clear history', async () => {
    vi.mocked(assistantApi.history).mockResolvedValue({
      items: [
        {
          id: 'history-1',
          message: 'سؤال محفوظ',
          reply: 'رد محفوظ',
          createdAt: action.createdAt,
          action: null,
        },
      ],
    });
    vi.mocked(assistantApi.clearHistory).mockResolvedValue(undefined);
    renderPage();
    const user = userEvent.setup();
    const history = screen.getByRole('complementary', { name: 'المحادثات' });
    await user.click(await within(history).findByRole('button', { name: 'سؤال محفوظ' }));
    expect(screen.getByText('رد محفوظ')).toBeVisible();
    await user.click(within(history).getByRole('button', { name: 'امسح السجل' }));
    expect(assistantApi.clearHistory).not.toHaveBeenCalled();
    await user.click(within(history).getByRole('button', { name: 'أكّد مسح السجل' }));
    expect(assistantApi.clearHistory).toHaveBeenCalledOnce();
    expect(screen.queryByText('رد محفوظ')).not.toBeInTheDocument();
  });
});
