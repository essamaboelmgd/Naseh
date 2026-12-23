import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureApi } from './capture-api';
import { SmsAutoRecordSetting } from './SmsAutoRecordSetting';

vi.mock('./capture-api', () => ({
  captureApi: { smsSettings: vi.fn(), setSmsAutoRecord: vi.fn() },
}));

const settings = (autoRecord: boolean) => ({
  autoRecord,
  consentedAt: autoRecord ? '2026-12-22T10:00:00.000Z' : null,
  senders: [
    { id: 's1', sender: 'ADIB', defaultAccountId: null, createdAt: '2026-12-22T10:00:00.000Z' },
  ],
  maxSenders: null,
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SmsAutoRecordSetting />
    </QueryClientProvider>,
  );
}

describe('SmsAutoRecordSetting', () => {
  beforeEach(() => {
    vi.mocked(captureApi.smsSettings).mockReset();
    vi.mocked(captureApi.setSmsAutoRecord).mockReset();
  });

  it('shows auto-record is off and cannot be turned on from the web', async () => {
    vi.mocked(captureApi.smsSettings).mockResolvedValue(settings(false));
    show();
    expect(await screen.findByText('شغّله من تطبيق أندرويد')).toBeInTheDocument();
    const toggle = screen.getByRole('switch');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toBeDisabled();
  });

  it('turns auto-record off', async () => {
    vi.mocked(captureApi.smsSettings).mockResolvedValue(settings(true));
    vi.mocked(captureApi.setSmsAutoRecord).mockResolvedValue(settings(false));
    show();
    const toggle = await screen.findByRole('switch', { checked: true });
    await userEvent.click(toggle);
    await waitFor(() => {
      expect(captureApi.setSmsAutoRecord).toHaveBeenCalledWith(false);
    });
    await waitFor(() => {
      expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });
  });
});
