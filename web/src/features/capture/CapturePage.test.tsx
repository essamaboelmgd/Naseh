import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuestLocale } from '@/lib/i18n/useTranslation';
import { setUiLocale } from '@/lib/i18n/ui-text';
import { captureApi } from './capture-api';
import { CapturePage } from './CapturePage';

vi.mock('@/features/finance/hooks', () => ({
  useAccounts: () => ({ data: { accounts: [] }, isPending: false, error: null }),
  useCategories: () => ({ data: { categories: [] }, isPending: false, error: null }),
}));

vi.mock('./capture-api', () => ({
  captureApi: { list: vi.fn() },
}));

vi.mock('./CsvImport', () => ({ CsvImport: () => null }));
vi.mock('./ReviewCard', () => ({ ReviewCard: () => null }));
vi.mock('./SmsAutoRecordSetting', () => ({ SmsAutoRecordSetting: () => null }));
vi.mock('@/features/telegram/TelegramConnect', () => ({ TelegramConnect: () => null }));

afterEach(() => setUiLocale('ar'));

function showCapture(total: number) {
  setUiLocale('en');
  vi.mocked(captureApi.list).mockResolvedValue({
    page: 1,
    pageSize: 20,
    total,
    items: [],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GuestLocale.Provider value="en">
        <MemoryRouter>
          <CapturePage />
        </MemoryRouter>
      </GuestLocale.Provider>
    </QueryClientProvider>,
  );
}

describe('CapturePage review notice', () => {
  it('does not show a waiting notice when there are no candidates', async () => {
    showCapture(0);

    expect(await screen.findByText('No transactions need review right now.')).toBeInTheDocument();
    expect(screen.queryByText(/You have .* to review/)).not.toBeInTheDocument();
  });

  it('uses a complete singular sentence when one candidate needs review', async () => {
    showCapture(1);

    const notice = await screen.findByText(
      'You have 1 transaction to review. Choose a category and confirm.',
    );
    expect(notice.closest('[role="status"]')).toBeInTheDocument();
  });
});
